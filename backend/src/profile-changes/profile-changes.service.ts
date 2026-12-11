import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OtpService } from '../auth/otp.service';
import { OtpPurpose } from '../auth/otp-purpose';
import { UsersService } from '../users/users.service';
import { ContactProofService } from '../auth/contact-proof.service';
import { ContactSecurityService } from '../auth/contact-security.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { normalizeGulfPhone } from '../common/phone/gulf-phone.util';
import { ActorType, Prisma } from '@prisma/client';
import {
    normalizeSearchQuery,
    normalizePhone,
    resolveUserIds,
    isUuid,
    mergeWhereWithSearch,
} from '../common/search/admin-entity-search.util';

export interface ProfileChangeContext {
    ip?: string | null;
    userAgent?: string | null;
}

const MERCHANT_ROLES = ['VENDOR', 'MERCHANT'];
const MAX_REQUESTS_PER_DAY = 3;

@Injectable()
export class ProfileChangesService {
    private readonly logger = new Logger(ProfileChangesService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly otpService: OtpService,
        private readonly notifications: NotificationsService,
        private readonly auditLogs: AuditLogsService,
        private readonly usersService: UsersService,
        private readonly proof: ContactProofService,
        private readonly security: ContactSecurityService,
    ) {}

    private assertMerchantRole(role: string) {
        if (!MERCHANT_ROLES.includes(role)) {
            throw new ForbiddenException('Profile change requests are available for merchants only');
        }
    }

    private normalizeNewValue(field: 'email' | 'phone', value: string): string {
        if (field === 'email') {
            return value.trim().toLowerCase();
        }
        return normalizeGulfPhone(value);
    }

    private async enforceDailyRateLimit(userId: string) {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const count = await this.prisma.profileChangeRequest.count({
            where: { userId, requestedAt: { gte: since } },
        });
        if (count >= MAX_REQUESTS_PER_DAY) {
            throw new BadRequestException('Too many profile change requests. Try again in 24 hours.');
        }
    }

    private async loadMerchant(userId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        this.assertMerchantRole(user.role);
        return user;
    }

    private async logSecurity(
        user: { id: string; email: string },
        action: string,
        isSuccess: boolean,
        ctx?: ProfileChangeContext,
    ) {
        await this.prisma.securityLog
            .create({
                data: {
                    userId: user.id,
                    email: user.email,
                    action,
                    isSuccess,
                    ipAddress: ctx?.ip ?? undefined,
                    device: ctx?.userAgent ?? undefined,
                },
            })
            .catch(() => undefined);
    }

    private async assertContactAvailable(
        field: 'email' | 'phone',
        value: string,
        excludeUserId: string,
    ) {
        if (field === 'email') {
            await this.usersService.assertEmailAvailable(value, excludeUserId);
        } else {
            await this.usersService.assertPhoneAvailable(value, excludeUserId);
        }
    }

    /**
     * Step 1 — proof code to the merchant's OTHER verified channel
     * (phone change -> verified email, email change -> verified phone on WhatsApp).
     * The old behaviour (code to the SAME channel being changed) gave no protection against a
     * stolen session, because whoever holds the session also holds that channel's inbox/WhatsApp.
     */
    async requestOtp(
        userId: string,
        field: 'email' | 'phone',
        language: 'ar' | 'en' = 'ar',
        ctx?: ProfileChangeContext,
    ) {
        const user = await this.loadMerchant(userId);
        try {
            const res = await this.proof.send(user, field, language);
            await this.logSecurity(user, 'PROFILE_CHANGE_PROOF_SENT', true, ctx);
            return { ...res, sent: true };
        } catch (err) {
            await this.logSecurity(user, 'PROFILE_CHANGE_PROOF_SEND_FAILED', false, ctx);
            throw err;
        }
    }

    /** Step 2 — verifies the proof, then sends an OTP to the NEW contact (never adopted unverified). */
    async sendNewContactOtp(
        userId: string,
        field: 'email' | 'phone',
        rawNewValue: string,
        proofCode: string,
        ctx?: ProfileChangeContext,
    ) {
        const user = await this.loadMerchant(userId);
        const newValue = this.normalizeNewValue(field, rawNewValue);
        const oldValue = field === 'email' ? user.email : user.phone;

        if (oldValue && this.normalizeNewValue(field, oldValue) === newValue) {
            throw new BadRequestException('New value must differ from the current value');
        }

        const existingPending = await this.prisma.profileChangeRequest.findFirst({
            where: { userId, field, status: 'PENDING_REVIEW' },
        });
        if (existingPending) {
            throw new ConflictException('A pending change request already exists for this field');
        }

        await this.enforceDailyRateLimit(userId);
        await this.assertContactAvailable(field, newValue, userId);

        try {
            await this.proof.verify(user, field, proofCode);
        } catch (err) {
            await this.logSecurity(user, 'PROFILE_CHANGE_PROOF_FAILED', false, ctx);
            throw err;
        }

        const result = await this.otpService.issueAndSend({
            channel: field === 'email' ? 'email' : 'whatsapp',
            purpose: OtpPurpose.PROFILE_CHANGE,
            audience: 'vendor',
            email: field === 'email' ? newValue : user.email,
            phone: field === 'phone' ? newValue : (user.phone ?? undefined),
            name: user.name,
            role: user.role,
            metadata: { audience: 'vendor', target: 'new', field, newValue },
        });
        if (!result.sent) {
            await this.logSecurity(user, 'PROFILE_CHANGE_NEW_CONTACT_SEND_FAILED', false, ctx);
            throw new BadRequestException({
                statusCode: 400,
                code: 'NEW_CONTACT_SEND_FAILED',
                message:
                    field === 'email'
                        ? 'Failed to send the verification email to the new address'
                        : 'Failed to send the WhatsApp code to the new number',
                messageAr:
                    field === 'email'
                        ? 'تعذّر إرسال رمز التحقق إلى البريد الجديد.'
                        : 'تعذّر إرسال رمز واتساب إلى الرقم الجديد.',
            });
        }

        await this.logSecurity(user, 'PROFILE_CHANGE_NEW_CONTACT_OTP_SENT', true, ctx);
        return { success: true, sent: true, channel: result.channel, expiresInMinutes: result.expiresInMinutes };
    }

    /** Step 3 — the NEW contact's OTP is verified here; only then is a request raised for admin review. */
    async submitChangeRequest(
        userId: string,
        field: 'email' | 'phone',
        rawNewValue: string,
        otp: string,
        ctx?: ProfileChangeContext,
    ) {
        const user = await this.loadMerchant(userId);

        const newValue = this.normalizeNewValue(field, rawNewValue);
        const oldValue = field === 'email' ? user.email : user.phone;

        if (oldValue && this.normalizeNewValue(field, oldValue) === newValue) {
            throw new BadRequestException('New value must differ from the current value');
        }

        const existingPending = await this.prisma.profileChangeRequest.findFirst({
            where: { userId, field, status: 'PENDING_REVIEW' },
        });
        if (existingPending) {
            throw new ConflictException('A pending change request already exists for this field');
        }

        await this.enforceDailyRateLimit(userId);
        await this.assertContactAvailable(field, newValue, userId);

        try {
            await this.otpService.verify({
                channel: field === 'email' ? 'email' : 'whatsapp',
                purpose: OtpPurpose.PROFILE_CHANGE,
                code: otp,
                email: field === 'email' ? newValue : user.email,
                phone: field === 'phone' ? newValue : undefined,
            });
        } catch (err) {
            await this.logSecurity(user, 'PROFILE_CHANGE_NEW_CONTACT_FAILED', false, ctx);
            throw err;
        }

        const request = await this.prisma.profileChangeRequest.create({
            data: {
                userId,
                field,
                oldValue: oldValue ?? null,
                newValue,
                status: 'PENDING_REVIEW',
                // Proof + new-contact OTP both passed: the new value is already proven.
                metadata: {
                    newValueVerified: true,
                    ipAddress: ctx?.ip ?? null,
                    userAgent: ctx?.userAgent ?? null,
                },
            },
        });
        await this.logSecurity(user, 'PROFILE_CHANGE_REQUESTED', true, ctx);

        const admins = await this.prisma.user.findMany({
            where: { role: { in: ['ADMIN', 'SUPER_ADMIN', 'SUPPORT'] } },
            select: { id: true },
        });
        for (const admin of admins) {
            await this.notifications.create({
                recipientId: admin.id,
                recipientRole: 'ADMIN',
                type: 'SYSTEM',
                titleAr: 'طلب تغيير بيانات تاجر',
                titleEn: 'Merchant Profile Change Request',
                messageAr: `طلب التاجر ${user.name} تغيير ${field === 'email' ? 'البريد' : 'الجوال'} إلى ${newValue}`,
                messageEn: `Merchant ${user.name} requested ${field} change to ${newValue}`,
                metadata: { type: 'PROFILE_CHANGE_REQUEST', requestId: request.id },
            });
        }

        await this.auditLogs.logAction({
            action: 'PROFILE_CHANGE_REQUESTED',
            entity: 'ProfileChangeRequest',
            actorType: ActorType.VENDOR,
            actorId: userId,
            metadata: { requestId: request.id, field, newValue },
        });

        return { success: true, requestId: request.id, status: request.status };
    }

    async getMyPending(userId: string) {
        return this.prisma.profileChangeRequest.findMany({
            where: { userId, status: 'PENDING_REVIEW' },
            orderBy: { requestedAt: 'desc' },
        });
    }

    async getPendingForAdmin(search?: string) {
        const q = normalizeSearchQuery(search);
        let where: Prisma.ProfileChangeRequestWhereInput = { status: 'PENDING_REVIEW' };

        if (q) {
            const or: Prisma.ProfileChangeRequestWhereInput[] = [
                { field: { contains: q, mode: 'insensitive' } },
                { oldValue: { contains: q, mode: 'insensitive' } },
                { newValue: { contains: q, mode: 'insensitive' } },
                { user: { name: { contains: q, mode: 'insensitive' } } },
                { user: { email: { contains: q, mode: 'insensitive' } } },
                { user: { phone: { contains: q, mode: 'insensitive' } } },
            ];

            const phoneNorm = normalizePhone(q);
            if (phoneNorm && phoneNorm !== q) {
                or.push(
                    { oldValue: { contains: phoneNorm, mode: 'insensitive' } },
                    { newValue: { contains: phoneNorm, mode: 'insensitive' } },
                    { user: { phone: { contains: phoneNorm, mode: 'insensitive' } } },
                );
            }

            if (isUuid(q)) {
                or.push({ id: q });
                or.push({ userId: q });
            }

            const userIds = await resolveUserIds(this.prisma, q);
            if (userIds.length) or.push({ userId: { in: userIds } });

            where = mergeWhereWithSearch(where, { OR: or });
        }

        return this.prisma.profileChangeRequest.findMany({
            where,
            include: {
                user: { select: { id: true, name: true, email: true, phone: true, role: true } },
            },
            orderBy: { requestedAt: 'asc' },
        });
    }

    private async syncSupabaseAuth(userId: string, field: 'email' | 'phone', newValue: string) {
        const supabaseUrl = process.env.SUPABASE_URL || '';
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
        if (!supabaseUrl || !supabaseServiceKey) {
            this.logger.warn('Supabase credentials missing; skipping auth sync for profile change');
            return;
        }

        const { createClient } = require('@supabase/supabase-js');
        const supabase = createClient(supabaseUrl, supabaseServiceKey);
        const payload = field === 'email' ? { email: newValue } : { phone: newValue };
        const { error } = await supabase.auth.admin.updateUserById(userId, payload);
        if (error) {
            this.logger.error(`Supabase auth update failed for ${userId}: ${error.message}`);
            throw new BadRequestException('Failed to sync authentication profile');
        }
    }

    async resolveRequest(
        requestId: string,
        action: 'APPROVE' | 'REJECT',
        adminId: string,
        rejectionReason?: string,
    ) {
        const request = await this.prisma.profileChangeRequest.findUnique({
            where: { id: requestId },
            include: { user: true },
        });

        if (!request || request.status !== 'PENDING_REVIEW') {
            throw new BadRequestException('Request not found or already resolved');
        }

        if (action === 'APPROVE') {
            const field = request.field as 'email' | 'phone';
            // Same canonical, case-insensitive / every-spelling gate as registration.
            await this.assertContactAvailable(field, request.newValue, request.userId);

            await this.syncSupabaseAuth(request.userId, field, request.newValue);

            // Requests raised under the current flow carry the proof that the NEW contact was
            // confirmed by OTP. Older pending requests did not, so their new value stays unverified.
            const newValueVerified =
                (request.metadata as { newValueVerified?: boolean } | null)?.newValueVerified === true;
            const verifiedAt = newValueVerified ? new Date() : null;

            await this.prisma.user.update({
                where: { id: request.userId },
                data:
                    field === 'email'
                        ? { email: request.newValue, emailVerifiedAt: verifiedAt }
                        : { phone: request.newValue, phoneVerifiedAt: verifiedAt },
            });

            // Hardening: every session ends, withdrawals pause for 12h, and the OLD contacts are alerted.
            const protection = await this.security.protectAfterContactChange(request.userId);
            await this.security.notifyOldContacts({
                userId: request.userId,
                role: request.user.role,
                name: request.user.name,
                field,
                source: 'ADMIN',
                oldEmail: request.user.email,
                oldPhone: request.user.phone,
                oldCountryCode: request.user.countryCode,
                newValue: request.newValue,
                // The approval notification below already lands in the merchant's inbox.
                inApp: false,
            });
            await this.logSecurity(request.user, 'PROFILE_CHANGE_APPROVED', true);
            this.logger.log(
                `Profile change ${requestId} approved: field=${field} sessionsRevoked=${protection.sessionsRevoked}`,
            );

            await this.notifications.notifyUser(request.userId, request.user.role, {
                titleAr: 'تمت الموافقة على تغيير البيانات',
                titleEn: 'Profile Change Approved',
                messageAr: `تم تحديث ${field === 'email' ? 'بريدك' : 'رقم جوالك'} بنجاح.`,
                messageEn: `Your ${field} has been updated successfully.`,
                type: 'system',
            });
        } else {
            await this.logSecurity(request.user, 'PROFILE_CHANGE_REJECTED', false);
            await this.notifications.notifyUser(request.userId, request.user.role, {
                titleAr: 'تم رفض طلب تغيير البيانات',
                titleEn: 'Profile Change Rejected',
                messageAr: rejectionReason || 'تم رفض طلبك. يرجى التواصل مع الدعم.',
                messageEn: rejectionReason || 'Your request was rejected. Please contact support.',
                type: 'alert',
            });
        }

        const updated = await this.prisma.profileChangeRequest.update({
            where: { id: requestId },
            data: {
                status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
                resolvedAt: new Date(),
                resolvedBy: adminId,
                rejectionReason: action === 'REJECT' ? rejectionReason ?? null : null,
            },
        });

        await this.auditLogs.logAction({
            action: action === 'APPROVE' ? 'PROFILE_CHANGE_APPROVED' : 'PROFILE_CHANGE_REJECTED',
            entity: 'ProfileChangeRequest',
            actorType: ActorType.ADMIN,
            actorId: adminId,
            metadata: { requestId, targetUserId: request.userId, field: request.field, action },
        });

        return updated;
    }
}
