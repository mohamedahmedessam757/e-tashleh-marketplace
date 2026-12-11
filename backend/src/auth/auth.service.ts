import {
    Injectable,
    Logger,
    UnauthorizedException,
    ConflictException,
    BadRequestException,
    ForbiddenException,
} from '@nestjs/common';
import { randomBytes } from 'crypto';
import { ActorType, Prisma } from '@prisma/client';
import {
    UsersService,
    emailAlreadyRegisteredError,
    phoneAlreadyRegisteredError,
} from '../users/users.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UAParser } from 'ua-parser-js';
import {
    enrichSessionLocations,
    normalizeClientIp,
    resolveIpLocationAsync,
    resolveIpLocationSync,
} from '../common/ip/ip-geolocation.util';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { LoginDto } from './dto/login.dto';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';
import { OtpService } from './otp.service';
import { OtpPurpose, OtpChannel } from './otp-purpose';
import { WidersContactSyncService } from '../widers/widers-contact-sync.service';
import { WhatsAppChannelService } from '../widers/whatsapp-channel.service';
import { normalizeGulfPhone } from '../common/phone/gulf-phone.util';
import { sanitizeUser } from '../common/user-sanitizer';
import { resolveJwtExpiresIn } from './jwt-expiry.util';
import { verifyDeepLinkToken } from './deep-link-token.util';

@Injectable()
export class AuthService {
    private readonly logger = new Logger(AuthService.name);

    constructor(
        private usersService: UsersService,
        private jwtService: JwtService,
        private prisma: PrismaService,
        private auditLogs: AuditLogsService,
        private platformSettings: PlatformSettingsService,
        private otpService: OtpService,
        private contactSync: WidersContactSyncService,
        private whatsappChannel: WhatsAppChannelService,
    ) { }

    private scheduleWidersContactSync(user: {
        id: string;
        phone: string | null;
        role: string;
        whatsappOptIn?: boolean;
        widersContactId?: string | null;
    }): void {
        void this.contactSync
            .syncOnLoginIfMissing({
                id: user.id,
                phone: user.phone,
                role: user.role as any,
                whatsappOptIn: user.whatsappOptIn ?? true,
                widersContactId: user.widersContactId ?? null,
            })
            .catch((err) =>
                this.logger.warn(
                    `Widers contact sync on login failed for ${user.id}: ${err instanceof Error ? err.message : err}`,
                ),
            );
    }

    private static readonly STAFF_ROLES = new Set([
        'ADMIN',
        'SUPER_ADMIN',
        'SUPPORT',
        'VERIFICATION_OFFICER',
        'ACCOUNTANT',
    ]);

    private audienceForRole(role: string): 'customer' | 'vendor' | 'admin' {
        if (role === 'VENDOR') return 'vendor';
        if (AuthService.STAFF_ROLES.has(role)) return 'admin';
        return 'customer';
    }

    private isStaffRole(role: string): boolean {
        return AuthService.STAFF_ROLES.has(role);
    }

    /**
     * Gate login OTP: panel role must match DB role BEFORE any WhatsApp/email send.
     * customer panel → CUSTOMER only; merchant panel → VENDOR only.
     */
    private assertLoginPanelRole(
        userRole: string,
        panelRole: 'customer' | 'merchant',
    ): void {
        const expected = panelRole === 'merchant' ? 'VENDOR' : 'CUSTOMER';
        if (userRole !== expected) {
            throw new ForbiddenException(
                'Incorrect account type (try switching between customer/merchant)',
            );
        }
    }

    private normalizeLoginEmail(email: string): string {
        return String(email || '').trim().toLowerCase();
    }

    async validateUser(email: string, pass: string): Promise<any> {
        const user = await this.usersService.findByEmail(email);
        if (user && (await bcrypt.compare(pass, user.passwordHash))) {
            const { passwordHash, ...result } = user;
            return result;
        }
        return null;
    }

    async login(user: any, ip?: string, userAgent?: string, fingerprint?: string) {
        // Suspended / inactive staff may still obtain a session so the dashboard can render
        // an access banner (mutations remain blocked by AccountWriteGuard).
        let adminInactive = false;
        if (this.isStaffRole(user.role)) {
            const adminPerm = await this.prisma.adminPermission.findUnique({
                where: { userId: user.id },
            });
            if (adminPerm && !adminPerm.isActive) {
                adminInactive = true;
                if (user.status === 'ACTIVE') {
                    user = { ...user, status: 'SUSPENDED' };
                }
            }
        }
        const accountAccessBlocked =
            user.status === 'SUSPENDED' || user.status === 'BLOCKED' || adminInactive;
        user = { ...user, accountAccessBlocked, adminInactive };

        const payload = { email: user.email, sub: user.id, role: user.role, jti: randomBytes(8).toString('hex') };
        const token = this.jwtService.sign(payload, {
            expiresIn: resolveJwtExpiresIn(user.role) as `${number}${'s' | 'm' | 'h' | 'd'}`,
        });

        // Enrich Session Data using 2026 Best Practices
        const parser = new UAParser(userAgent);
        const ua = parser.getResult();
        const osName = ua.os.name ? `${ua.os.name} ${ua.os.version || ''}` : 'Unknown OS';
        const browserName = ua.browser.name ? `${ua.browser.name} ${ua.browser.version || ''}` : 'Unknown Browser';
        const deviceName = ua.device.model ? `${ua.device.vendor || ''} ${ua.device.model}` : browserName;

        const cleanIp = normalizeClientIp(ip);

        let location =
            resolveIpLocationSync(cleanIp, 'en') ||
            (await resolveIpLocationAsync(cleanIp, 'en'));

        // Session Deduplication Logic: Upsert if fingerprint exists
        if (fingerprint) {
            const sessions = await this.prisma.session.findMany({
                where: { userId: user.id, fingerprint: fingerprint }
            });

            if (sessions.length > 0) {
                // Update the most recent matching session
                await this.prisma.session.update({
                    where: { id: sessions[0].id },
                    data: {
                        token: token,
                        ip: cleanIp,
                        os: osName,
                        location: location,
                        device: deviceName,
                        lastActive: new Date(),
                    }
                });

                // Fetch permissions for Admin/Support/SuperAdmin/VerificationOfficer (2026 fix)
                let permissions = null;
                if (['ADMIN', 'SUPPORT', 'SUPER_ADMIN', 'VERIFICATION_OFFICER'].includes(user.role)) {
                    permissions = await this.prisma.adminPermission.findUnique({
                        where: { userId: user.id }
                    });
                }

                this.scheduleWidersContactSync(user);

                return {
                    access_token: token,
                    user: user,
                    permissions: permissions,
                };
            }
        }

        // Otherwise create new unique session. A same-second duplicate token updates the existing row.
        try {
            await this.prisma.session.create({
                data: {
                    userId: user.id,
                    token: token,
                    fingerprint: fingerprint,
                    ip: cleanIp,
                    device: deviceName,
                    os: osName,
                    location: location,
                }
            });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002'
            ) {
                await this.prisma.session.update({
                    where: { token },
                    data: {
                        userId: user.id,
                        fingerprint: fingerprint,
                        ip: cleanIp,
                        device: deviceName,
                        os: osName,
                        location: location,
                        lastActive: new Date(),
                    },
                });
            } else {
                throw error;
            }
        }

        // Log Admin Activity for 2026 Audit Standards
        if (['ADMIN', 'SUPER_ADMIN', 'SUPPORT', 'VERIFICATION_OFFICER'].includes(user.role)) {
            const loginMetadata = {
                os: osName,
                fingerprint: fingerprint || 'none',
                ip: cleanIp,
                browser: browserName,
                device: deviceName,
                location: location
            };

            const logData = {
                adminId: user.id,
                email: user.email,
                action: 'LOGIN',
                ipAddress: cleanIp,
                userAgent: userAgent,
                deviceType: ua.device.type || 'desktop',
                browser: browserName,
                location: location,
                metadata: loginMetadata
            };

            // 2026 Admin Session Management: Deduplicated Activity Logging
            await this.platformSettings.logAdminActivity(
                user.id,
                user.email,
                'LOGIN',
                loginMetadata,
                { 
                    ip: cleanIp, 
                    ua: userAgent, 
                    device: deviceName, 
                    browser: browserName, 
                    location: location 
                }
            );

            // 2026 Global Audit Stream Integration
            await this.auditLogs.logAction({
                action: 'LOGIN',
                entity: 'USER',
                actorType: ActorType.ADMIN,
                actorId: user.id,
                actorName: user.name,
                reason: `Administrative login from ${browserName} on ${osName}`,
                metadata: loginMetadata
            });
        }

        // Fetch permissions if Admin/Support/SuperAdmin/VerificationOfficer
        let permissions = null;
        if (['ADMIN', 'SUPPORT', 'SUPER_ADMIN', 'VERIFICATION_OFFICER'].includes(user.role)) {
            permissions = await this.prisma.adminPermission.findUnique({
                where: { userId: user.id }
            });
        }

        this.scheduleWidersContactSync(user);

        return {
            access_token: token,
            user: user,
            permissions: permissions
        };
    }

    /**
     * One mailbox + one mobile number = one account, regardless of case or formatting.
     * Runs before an OTP is sent (and again inside UsersService.create as the final guard),
     * so a merchant waiting for approval can never open a second application.
     */
    private async assertRegistrationIdentityAvailable(email: string, phone: string): Promise<void> {
        if (await this.usersService.findByEmail(email)) {
            throw emailAlreadyRegisteredError();
        }
        if (await this.usersService.findByPhone(phone)) {
            throw phoneAlreadyRegisteredError();
        }
    }

    /**
     * Records that the account holder proved control of the email on file (OTP).
     * Best-effort: a failure here must never block registration or login.
     */
    private async markEmailVerified<T extends { id: string; email: string; emailVerifiedAt?: Date | null }>(
        user: T,
    ): Promise<T | null> {
        if (user.emailVerifiedAt) return null;
        try {
            const at = new Date();
            const { count } = await this.prisma.user.updateMany({
                where: { id: user.id, email: user.email, emailVerifiedAt: null },
                data: { emailVerifiedAt: at },
            });
            return count > 0 ? { ...user, emailVerifiedAt: at } : null;
        } catch (err) {
            this.logger.warn(
                `Failed to record email verification for ${user.id}: ${err instanceof Error ? err.message : err}`,
            );
            return null;
        }
    }

    /**
     * Records that the account holder proved control of the phone on file (WhatsApp OTP).
     * Best-effort, same contract as {@link markEmailVerified}.
     */
    private async markPhoneVerified<T extends { id: string; phone?: string | null; phoneVerifiedAt?: Date | null }>(
        user: T,
    ): Promise<T | null> {
        if (!user.phone || user.phoneVerifiedAt) return null;
        try {
            const at = new Date();
            const { count } = await this.prisma.user.updateMany({
                where: { id: user.id, phone: user.phone, phoneVerifiedAt: null },
                data: { phoneVerifiedAt: at },
            });
            return count > 0 ? { ...user, phoneVerifiedAt: at } : null;
        } catch (err) {
            this.logger.warn(
                `Failed to record phone verification for ${user.id}: ${err instanceof Error ? err.message : err}`,
            );
            return null;
        }
    }

    async register(createUserDto: CreateUserDto) {
        // Registration must always be backed by a verified OTP. The previous
        // `if (phone)` guard let a request without a phone skip verification entirely.
        if (!createUserDto.phone?.trim()) {
            throw new BadRequestException({
                statusCode: 400,
                code: 'PHONE_REQUIRED',
                message: 'Phone number is required to register.',
                messageAr: 'رقم الجوال مطلوب لإكمال التسجيل.',
            });
        }
        await this.assertRegistrationIdentityAvailable(createUserDto.email, createUserDto.phone);

        const channel: OtpChannel = createUserDto.otpChannel ?? 'whatsapp';
        await this.otpService.assertRegisterVerified(
            createUserDto.phone,
            createUserDto.email,
            channel,
        );
        let user = await this.usersService.create(createUserDto);
        // An email-channel registration OTP already proved control of the mailbox.
        if (channel === 'email') {
            user = (await this.markEmailVerified(user)) ?? user;
        } else {
            // A WhatsApp registration OTP proved control of the phone number.
            user = (await this.markPhoneVerified(user)) ?? user;
        }
        try {
            await this.deliverPostRegistrationWhatsApp(user);
        } catch (err) {
            this.logger.warn(
                `Post-registration WhatsApp flow failed for ${user.id}: ${err instanceof Error ? err.message : err}`,
            );
        }
        return sanitizeUser(user as unknown as Record<string, unknown>);
    }

    /** Sync Widers contact first so template variables (name) resolve, then send welcome. */
    private async deliverPostRegistrationWhatsApp(user: {
        id: string;
        phone: string | null;
        countryCode: string | null;
        name: string;
        role: string;
        whatsappOptIn?: boolean;
    }): Promise<void> {
        await this.contactSync.syncRegisteredUser(user.id).catch((err) => {
            this.logger.warn(
                `Widers contact sync after register failed for ${user.id}: ${err instanceof Error ? err.message : err}`,
            );
        });
        await this.sendWelcomeWhatsApp(user);
    }

    private async sendWelcomeWhatsApp(user: {
        id: string;
        phone: string | null;
        countryCode: string | null;
        name: string;
        role: string;
        whatsappOptIn?: boolean;
    }): Promise<void> {
        if (!user.phone || user.whatsappOptIn === false) return;

        const family =
            user.role === 'VENDOR'
                ? 'txn_store_under_review'
                : user.role === 'CUSTOMER'
                  ? 'welcome_customer'
                  : null;
        if (!family) return;

        const phone = normalizeGulfPhone(user.phone, user.countryCode);
        const result = await this.whatsappChannel.sendByFamily(family, {
            phone,
            language: 'ar',
            fields: { name: user.name?.trim() || 'مستخدم' },
            logContext: { recipientUserId: user.id },
        });
        if (!result.sent) {
            this.logger.warn(
                `Welcome WhatsApp failed for ${user.id} (${family}): ${result.error ?? 'unknown error'}`,
            );
        }
    }

    async initRegistration(
        email: string,
        phone: string,
        channel: OtpChannel,
        name?: string,
        audience: 'customer' | 'vendor' = 'customer',
    ) {
        await this.assertRegistrationIdentityAvailable(email, phone);

        const result = await this.otpService.issueAndSend({
            channel,
            phone,
            email,
            purpose: OtpPurpose.REGISTER,
            audience,
            name,
        });

        if (channel === 'whatsapp') {
            void this.contactSync
                .syncLead({ phone, email, name, audience })
                .catch((err) =>
                    this.logger.warn(
                        `Widers lead sync failed for ${email}: ${err instanceof Error ? err.message : err}`,
                    ),
                );
        }

        return {
            success: true,
            message:
                channel === 'email'
                    ? 'Verification code sent to your email'
                    : 'Verification code sent via WhatsApp',
            channel: result.channel,
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async verifyRegistrationOtp(
        email: string,
        phone: string,
        code: string,
        channel: OtpChannel,
    ) {
        await this.otpService.verify({
            channel,
            phone: channel === 'whatsapp' ? phone : undefined,
            email,
            purpose: OtpPurpose.REGISTER,
            code,
        });

        return {
            success: true,
            message:
                channel === 'email'
                    ? 'Email verified. You may complete registration.'
                    : 'Phone verified. You may complete registration.',
            channel,
        };
    }

    async resendRegistrationOtp(
        email: string,
        phone: string,
        channel: OtpChannel,
        name?: string,
        audience: 'customer' | 'vendor' = 'customer',
    ) {
        await this.assertRegistrationIdentityAvailable(email, phone);

        const result = await this.otpService.resend({
            channel,
            phone,
            email,
            purpose: OtpPurpose.REGISTER,
            audience,
            name,
        });

        return {
            success: true,
            message:
                channel === 'email'
                    ? 'Verification code resent to your email'
                    : 'Verification code resent via WhatsApp',
            channel: result.channel,
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async initiateMobileLogin(phone: string, panelRole: 'customer' | 'merchant') {
        const user = await this.usersService.findByPhone(phone);

        if (!user) {
            return null;
        }

        // Role gate BEFORE Widers/email — prevents OTP cost + spam on wrong panel
        this.assertLoginPanelRole(user.role, panelRole);

        if (!user.phone) {
            throw new BadRequestException('Account has no phone number on file');
        }

        const result = await this.otpService.issueAndSend({
            channel: 'whatsapp',
            phone: user.phone,
            purpose: OtpPurpose.LOGIN,
            audience: this.audienceForRole(user.role),
            name: user.name ?? undefined,
            email: user.email,
        });

        return {
            exists: true,
            otpSent: true,
            channel: 'whatsapp',
            expiresInMinutes: result.expiresInMinutes,
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
            },
        };
    }

    async initiateEmailLogin(email: string, panelRole: 'customer' | 'merchant') {
        const normalized = this.normalizeLoginEmail(email);
        const user =
            (await this.usersService.findByEmail(normalized)) ||
            (normalized !== email ? await this.usersService.findByEmail(email) : null);

        if (!user) {
            return null;
        }

        this.assertLoginPanelRole(user.role, panelRole);

        const result = await this.otpService.issueAndSend({
            channel: 'email',
            email: user.email,
            phone: user.phone ?? undefined,
            purpose: OtpPurpose.LOGIN,
            audience: this.audienceForRole(user.role),
            name: user.name ?? undefined,
        });

        return {
            exists: true,
            otpSent: true,
            channel: 'email',
            expiresInMinutes: result.expiresInMinutes,
            maskedEmail: user.email.replace(
                /^(.{1,2})(.*)(@.*)$/,
                (_, a, _mid, domain) => `${a}***${domain}`,
            ),
            user: {
                id: user.id,
                name: user.name,
                role: user.role,
            },
        };
    }

    async resendMobileLoginOtp(phone: string, panelRole: 'customer' | 'merchant') {
        const user = await this.usersService.findByPhone(phone);
        if (!user?.phone) {
            throw new UnauthorizedException('Account not found');
        }

        this.assertLoginPanelRole(user.role, panelRole);

        const result = await this.otpService.resend({
            channel: 'whatsapp',
            phone: user.phone,
            purpose: OtpPurpose.LOGIN,
            audience: this.audienceForRole(user.role),
            name: user.name ?? undefined,
            email: user.email,
        });

        return {
            success: true,
            message: 'Verification code resent via WhatsApp',
            channel: 'whatsapp',
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async resendEmailLoginOtp(email: string, panelRole: 'customer' | 'merchant') {
        const normalized = this.normalizeLoginEmail(email);
        const user =
            (await this.usersService.findByEmail(normalized)) ||
            (normalized !== email ? await this.usersService.findByEmail(email) : null);
        if (!user) {
            throw new UnauthorizedException('Account not found');
        }

        this.assertLoginPanelRole(user.role, panelRole);

        const result = await this.otpService.resend({
            channel: 'email',
            email: user.email,
            phone: user.phone ?? undefined,
            purpose: OtpPurpose.LOGIN,
            audience: this.audienceForRole(user.role),
            name: user.name ?? undefined,
        });

        return {
            success: true,
            message: 'Verification code resent to your email',
            channel: 'email',
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async verifyEmailLogin(
        email: string,
        code: string,
        panelRole: 'customer' | 'merchant',
        ip?: string,
        userAgent?: string,
        fingerprint?: string,
    ) {
        const normalized = this.normalizeLoginEmail(email);
        const user =
            (await this.usersService.findByEmail(normalized)) ||
            (normalized !== email ? await this.usersService.findByEmail(email) : null);
        if (!user) {
            throw new UnauthorizedException('User not found');
        }

        this.assertLoginPanelRole(user.role, panelRole);

        await this.otpService.verify({
            channel: 'email',
            email: user.email,
            purpose: OtpPurpose.LOGIN,
            code,
        });

        // A successful email OTP login proves the holder controls this mailbox.
        const verifiedUser = await this.markEmailVerified(user);

        return this.login(verifiedUser ?? user, ip, userAgent, fingerprint);
    }

    async verifyMobileLogin(
        phone: string,
        code: string,
        panelRole: 'customer' | 'merchant',
        ip?: string,
        userAgent?: string,
        fingerprint?: string,
    ) {
        const user = await this.usersService.findByPhone(phone);
        if (!user) {
            throw new UnauthorizedException('User not found');
        }

        this.assertLoginPanelRole(user.role, panelRole);

        await this.otpService.verify({
            channel: 'whatsapp',
            phone,
            purpose: OtpPurpose.LOGIN,
            code,
        });

        // A successful WhatsApp OTP login proves the holder controls this phone number.
        const verifiedUser = await this.markPhoneVerified(user);

        return this.login(verifiedUser ?? user, ip, userAgent, fingerprint);
    }

    /**
     * Staff 2FA — send OTP after password step (Admin / Support / etc.).
     */
    async sendStaffOtp(email: string, channel: OtpChannel) {
        const user = await this.usersService.findByEmail(email);
        if (!user || !this.isStaffRole(user.role)) {
            throw new UnauthorizedException('Staff account not found');
        }

        if (channel === 'whatsapp' && !user.phone) {
            throw new BadRequestException(
                'Admin account has no phone on file. Choose email OTP or add a phone number.',
            );
        }

        const result = await this.otpService.issueAndSend({
            channel,
            phone: channel === 'whatsapp' ? user.phone! : undefined,
            email: user.email,
            purpose: OtpPurpose.LOGIN,
            audience: 'admin',
            name: user.name ?? undefined,
            role: user.role,
        });

        if (!result.sent) {
            throw new BadRequestException(
                channel === 'whatsapp'
                    ? 'Failed to send WhatsApp OTP. Try again or use email.'
                    : 'Failed to send email OTP. Try again or use WhatsApp.',
            );
        }

        return {
            success: true,
            channel,
            expiresInMinutes: result.expiresInMinutes,
            maskedPhone:
                channel === 'whatsapp' && user.phone
                    ? user.phone.replace(/.(?=.{4})/g, '*')
                    : undefined,
            maskedEmail:
                channel === 'email'
                    ? user.email.replace(/^(.{1,2})(.*)(@.*)$/, (_, a, _m, d) => `${a}***${d}`)
                    : undefined,
        };
    }

    async verifyStaffOtp(email: string, code: string, channel: OtpChannel) {
        const user = await this.usersService.findByEmail(email);
        if (!user || !this.isStaffRole(user.role)) {
            throw new UnauthorizedException('Staff account not found');
        }

        if (channel === 'whatsapp' && !user.phone) {
            throw new BadRequestException('Admin account has no phone on file');
        }

        await this.otpService.verify({
            channel,
            phone: channel === 'whatsapp' ? user.phone! : undefined,
            email: user.email,
            purpose: OtpPurpose.LOGIN,
            code,
        });

        return { verified: true, success: true };
    }

    async resendStaffOtp(email: string, channel: OtpChannel) {
        return this.sendStaffOtp(email, channel);
    }

    async getUserProfile(userId: string) {
        const user = await this.usersService.findById(userId);
        if (!user) return null;
        // Return safe user object
        const { passwordHash, otpCode, otpExpiresAt, ...result } = user as any;

        let adminInactive = false;
        if (this.isStaffRole(result.role)) {
            const adminPerm = await this.prisma.adminPermission.findUnique({
                where: { userId },
                select: { isActive: true },
            });
            adminInactive = Boolean(adminPerm && !adminPerm.isActive);
        }

        const accountAccessBlocked =
            result.status === 'SUSPENDED' ||
            result.status === 'BLOCKED' ||
            adminInactive;

        return {
            ...result,
            adminInactive,
            accountAccessBlocked,
            status:
                adminInactive && result.status === 'ACTIVE'
                    ? 'SUSPENDED'
                    : result.status,
        };
    }

    async getActiveSessions(userId: string, currentToken?: string, locale: 'en' | 'ar' = 'en') {
        const sessions = await this.prisma.session.findMany({
            where: { userId },
            orderBy: { lastActive: 'desc' },
            select: {
                id: true,
                userId: true,
                device: true,
                os: true,
                ip: true,
                location: true,
                token: true,
                lastActive: true,
                createdAt: true,
            },
        });

        const enriched = await enrichSessionLocations(sessions, {
            locale,
            onPersist: async (id, location) => {
                await this.prisma.session.update({
                    where: { id },
                    data: { location },
                });
            },
        });

        return enriched.map(({ token, ...session }) => ({
            ...session,
            isCurrent: Boolean(currentToken && token === currentToken),
        }));
    }

    async terminateSession(userId: string, sessionId: string) {
        await this.prisma.session.deleteMany({
            where: { id: sessionId, userId: userId },
        });
        return { success: true };
    }

    async terminateAllOtherSessions(userId: string, currentToken: string) {
        await this.prisma.session.deleteMany({
            where: {
                userId,
                token: { not: currentToken }
            },
        });
        return { success: true };
    }

    async deleteAccount(userId: string) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { role: true },
        });
        if (user?.role === 'CUSTOMER') {
            const deletionAllowed = await this.platformSettings.isAccountDeletionEnabled();
            if (!deletionAllowed) {
                throw new ForbiddenException('Customer account self-deletion is currently disabled by the platform');
            }
        }

        // Optional Prisma delete if RLS/Triggers don't auto-cascade
        try {
            await this.prisma.user.delete({ where: { id: userId } });
        } catch (e) {
            // Prisma user delete skipped/failed, likely auto-cascaded or missing
        }

        // Delete from Supabase Auth
        const supabaseUrl = process.env.SUPABASE_URL || '';
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

        if (supabaseUrl && supabaseServiceKey) {
            // Import here to avoid overhead of module setup
            const { createClient } = require('@supabase/supabase-js');
            const supabase = createClient(supabaseUrl, supabaseServiceKey);

            await supabase.auth.admin.deleteUser(userId);
        }

        return { success: true };
    }

    async consumeDeepLink(dl: string, ip?: string, userAgent?: string) {
        const secret = process.env.AUTH_DEEP_LINK_SECRET?.trim();
        if (!secret) {
            throw new UnauthorizedException('Deep link authentication is not configured');
        }

        let payload;
        try {
            payload = verifyDeepLinkToken(secret, dl);
        } catch {
            throw new UnauthorizedException('Invalid or expired link');
        }

        const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (!uuidRe.test(payload.sub) || !uuidRe.test(payload.orderId)) {
            throw new UnauthorizedException('Invalid or expired link');
        }

        const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
        if (!user || user.status === 'BLOCKED' || user.status === 'SUSPENDED') {
            throw new UnauthorizedException('Account unavailable');
        }

        const expectedRole = payload.role === 'CUSTOMER' ? 'CUSTOMER' : 'VENDOR';
        if (user.role !== expectedRole) {
            throw new UnauthorizedException('Invalid or expired link');
        }

        if (payload.role === 'CUSTOMER') {
            const order = await this.prisma.order.findFirst({
                where: { id: payload.orderId, customerId: payload.sub },
            });
            if (!order) {
                throw new UnauthorizedException('Order access denied');
            }
        } else {
            const store = await this.prisma.store.findFirst({
                where: { ownerId: payload.sub },
            });
            if (!store) {
                throw new UnauthorizedException('Store not found');
            }
            const offer = await this.prisma.offer.findFirst({
                where: { orderId: payload.orderId, storeId: store.id },
            });
            if (!offer) {
                throw new UnauthorizedException('Order access denied');
            }
        }

        this.logger.log(
            `[DeepLink] consumed user=${payload.sub} order=${payload.orderId} jti=${payload.jti}`,
        );

        return this.login(user, ip, userAgent, `deeplink:${payload.jti}`);
    }
}
