import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from '../../auth/otp.service';
import { OtpPurpose } from '../../auth/otp-purpose';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';
import { normalizeGulfPhone } from '../../common/phone/gulf-phone.util';
import { ActorType } from '@prisma/client';
import { UsersService } from '../users.service';
import { ContactProofService } from '../../auth/contact-proof.service';
import { ContactSecurityService } from '../../auth/contact-security.service';

const MAX_INIT_PER_DAY = 3;

export interface ContactChangeContext {
    ip?: string | null;
    userAgent?: string | null;
    /** The caller's own session token; every OTHER session is revoked after a successful change. */
    sessionToken?: string | null;
}

/**
 * Customer self-service change of login email / phone. Policy:
 *   1. step-up proof through the OTHER verified channel (phone change -> verified email,
 *      email change -> verified phone),
 *   2. OTP to the NEW contact before it is adopted,
 *   3. the OLD contacts are alerted, other sessions revoked, withdrawals paused 12h,
 *   4. every step is written to the security log.
 */
@Injectable()
export class ContactChangeService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly otpService: OtpService,
        private readonly auditLogs: AuditLogsService,
        private readonly usersService: UsersService,
        private readonly proof: ContactProofService,
        private readonly security: ContactSecurityService,
    ) {}

    private assertCustomer(role: string) {
        if (role !== 'CUSTOMER') {
            throw new ForbiddenException('Contact change OTP is available for customers only');
        }
    }

    private normalize(field: 'email' | 'phone', value: string): string {
        if (field === 'email') return value.trim().toLowerCase();
        return normalizeGulfPhone(value);
    }

    private async enforceDailyRateLimit(userId: string) {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const count = await this.prisma.securityLog.count({
            where: {
                userId,
                action: { in: ['CONTACT_CHANGE_INIT', 'CONTACT_CHANGE_SUCCESS'] },
                createdAt: { gte: since },
            },
        });
        if (count >= MAX_INIT_PER_DAY) {
            throw new BadRequestException('Too many contact change attempts. Try again in 24 hours.');
        }
    }

    /** Case-insensitive / every-legacy-spelling uniqueness (same gate as registration). */
    private async assertUnique(field: 'email' | 'phone', value: string, excludeUserId: string) {
        if (field === 'email') {
            await this.usersService.assertEmailAvailable(value, excludeUserId);
        } else {
            await this.usersService.assertPhoneAvailable(value, excludeUserId);
        }
    }

    private async logSecurity(params: {
        userId: string;
        email?: string | null;
        action: string;
        isSuccess: boolean;
        ip?: string | null;
        device?: string | null;
    }) {
        await this.prisma.securityLog.create({
            data: {
                userId: params.userId,
                email: params.email ?? undefined,
                action: params.action,
                isSuccess: params.isSuccess,
                ipAddress: params.ip ?? undefined,
                device: params.device ?? undefined,
            },
        });
    }

    private async loadCustomer(userId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        this.assertCustomer(user.role);
        return user;
    }

    /**
     * Step 1 — sends the proof code to the OTHER verified channel of the account
     * (phone change -> verified email, email change -> verified phone on WhatsApp).
     */
    async sendProof(
        userId: string,
        field: 'email' | 'phone',
        language: 'ar' | 'en' = 'ar',
        ctx?: ContactChangeContext,
    ) {
        const user = await this.loadCustomer(userId);
        try {
            await this.enforceDailyRateLimit(userId);
            const res = await this.proof.send(user, field, language);
            await this.logSecurity({
                userId,
                email: user.email,
                action: 'CONTACT_CHANGE_PROOF_SENT',
                isSuccess: true,
                ip: ctx?.ip,
                device: ctx?.userAgent,
            });
            return res;
        } catch (err) {
            await this.logSecurity({
                userId,
                email: user.email,
                action: 'CONTACT_CHANGE_PROOF_SEND_FAILED',
                isSuccess: false,
                ip: ctx?.ip,
                device: ctx?.userAgent,
            }).catch(() => undefined);
            throw err;
        }
    }

    /** Step 2 — verifies the proof, then sends the OTP to the NEW contact. */
    async init(
        userId: string,
        field: 'email' | 'phone',
        rawNewValue: string,
        proofCode: string,
        ctx?: ContactChangeContext,
    ) {
        const user = await this.loadCustomer(userId);

        const newValue = this.normalize(field, rawNewValue);
        const oldValue = field === 'email' ? user.email : user.phone;

        if (oldValue && this.normalize(field, oldValue) === newValue) {
            throw new BadRequestException('New value must differ from the current value');
        }

        try {
            await this.enforceDailyRateLimit(userId);
            await this.assertUnique(field, newValue, userId);

            try {
                await this.proof.verify(user, field, proofCode);
            } catch (proofErr) {
                await this.logSecurity({
                    userId,
                    email: user.email,
                    action: 'CONTACT_CHANGE_PROOF_FAILED',
                    isSuccess: false,
                    ip: ctx?.ip,
                    device: ctx?.userAgent,
                }).catch(() => undefined);
                throw proofErr;
            }

            const otpResult = await this.otpService.issueAndSend({
                channel: field === 'email' ? 'email' : 'whatsapp',
                purpose: OtpPurpose.PROFILE_CHANGE,
                audience: 'customer',
                email: field === 'email' ? newValue : user.email,
                phone: field === 'phone' ? newValue : user.phone ?? undefined,
                name: user.name ?? undefined,
                role: 'customer',
                metadata: {
                    audience: 'customer',
                    target: 'new',
                    field,
                    newValue,
                },
            });
            if (!otpResult.sent) {
                throw new BadRequestException(
                    field === 'email'
                        ? 'Failed to send verification email'
                        : 'Failed to send WhatsApp OTP',
                );
            }

            await this.logSecurity({
                userId,
                email: user.email,
                action: 'CONTACT_CHANGE_INIT',
                isSuccess: true,
                ip: ctx?.ip,
                device: ctx?.userAgent,
            });

            await this.auditLogs.logAction({
                action: 'CONTACT_CHANGE_INIT',
                entity: 'USER',
                actorType: ActorType.CUSTOMER,
                actorId: userId,
                actorName: user.name ?? undefined,
                reason: `Proof verified; OTP sent to new ${field}`,
                metadata: {
                    field,
                    oldValue,
                    newValue,
                    ipAddress: ctx?.ip,
                    userAgent: ctx?.userAgent,
                },
            });

            return {
                success: true,
                message:
                    field === 'email'
                        ? 'Verification code sent to the new email address'
                        : 'Verification code sent to the new phone via WhatsApp',
                channel: field === 'email' ? 'email' : 'whatsapp',
            };
        } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            await this.logSecurity({
                userId,
                email: user.email,
                action: 'CONTACT_CHANGE_INIT_FAILED',
                isSuccess: false,
                ip: ctx?.ip,
                device: ctx?.userAgent,
            }).catch(() => undefined);
            await this.auditLogs
                .logAction({
                    action: 'CONTACT_CHANGE_INIT_FAILED',
                    entity: 'USER',
                    actorType: ActorType.CUSTOMER,
                    actorId: userId,
                    actorName: user.name ?? undefined,
                    reason,
                    metadata: {
                        field,
                        oldValue,
                        newValue,
                        ipAddress: ctx?.ip,
                        userAgent: ctx?.userAgent,
                    },
                })
                .catch(() => undefined);
            throw err;
        }
    }

    /** Step 3 — verifies the NEW contact's OTP and only then adopts it. */
    async verify(
        userId: string,
        field: 'email' | 'phone',
        rawNewValue: string,
        otp: string,
        ctx?: ContactChangeContext,
    ) {
        const user = await this.loadCustomer(userId);

        const newValue = this.normalize(field, rawNewValue);
        const oldValue = field === 'email' ? user.email : user.phone;

        try {
            await this.assertUnique(field, newValue, userId);

            await this.otpService.verify({
                channel: field === 'email' ? 'email' : 'whatsapp',
                purpose: OtpPurpose.PROFILE_CHANGE,
                code: otp,
                email: field === 'email' ? newValue : user.email,
                phone: field === 'phone' ? newValue : undefined,
            });

            const now = new Date();
            const updated = await this.prisma.user.update({
                where: { id: userId },
                // The OTP was delivered to the NEW contact, so it is verified from the start.
                data:
                    field === 'email'
                        ? { email: newValue, emailVerifiedAt: now }
                        : { phone: newValue, phoneVerifiedAt: now },
            });

            const protection = await this.security.protectAfterContactChange(userId, {
                keepSessionToken: ctx?.sessionToken,
            });

            await this.logSecurity({
                userId,
                email: updated.email,
                action: 'CONTACT_CHANGE_SUCCESS',
                isSuccess: true,
                ip: ctx?.ip,
                device: ctx?.userAgent,
            });

            await this.auditLogs.logAction({
                action: 'CONTACT_CHANGE_SUCCESS',
                entity: 'USER',
                actorType: ActorType.CUSTOMER,
                actorId: userId,
                actorName: user.name ?? undefined,
                previousState: oldValue ?? undefined,
                newState: newValue,
                reason: `${field} updated after proof + new-contact OTP verification`,
                metadata: {
                    field,
                    oldValue,
                    newValue,
                    sessionsRevoked: protection.sessionsRevoked,
                    withdrawalsFrozenUntil: protection.frozenUntil,
                    ipAddress: ctx?.ip,
                    userAgent: ctx?.userAgent,
                },
            });

            // Alert the OLD contacts so the real owner can react if this was not them.
            await this.security.notifyOldContacts({
                userId,
                role: user.role,
                name: user.name,
                field,
                source: 'SELF',
                oldEmail: user.email,
                oldPhone: user.phone,
                oldCountryCode: user.countryCode,
                newValue,
            });

            return {
                success: true,
                field,
                value: newValue,
                user: { id: updated.id, email: updated.email, phone: updated.phone },
            };
        } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            await this.logSecurity({
                userId,
                email: user.email,
                action: 'CONTACT_CHANGE_VERIFY_FAILED',
                isSuccess: false,
                ip: ctx?.ip,
                device: ctx?.userAgent,
            }).catch(() => undefined);
            await this.auditLogs
                .logAction({
                    action: 'CONTACT_CHANGE_VERIFY_FAILED',
                    entity: 'USER',
                    actorType: ActorType.CUSTOMER,
                    actorId: userId,
                    actorName: user.name ?? undefined,
                    reason,
                    metadata: {
                        field,
                        oldValue,
                        newValue,
                        ipAddress: ctx?.ip,
                        userAgent: ctx?.userAgent,
                    },
                })
                .catch(() => undefined);
            throw err;
        }
    }
}
