import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailChannelService } from '../email/email-channel.service';
import { WhatsAppChannelService } from '../widers/whatsapp-channel.service';
import { NotificationsService } from '../notifications/notifications.service';
import { resolveUserPhone } from '../common/phone/gulf-phone.util';
import type {
    ContactChangeNoticeField,
    ContactChangeNoticeSource,
} from '../email/templates/contact-change-notice.template';

/** Withdrawals stay paused for this long after any login-contact change or recovery. */
export const CONTACT_CHANGE_FREEZE_MS = 12 * 60 * 60 * 1000;

export function maskEmailValue(email: string): string {
    const [local = '', domain = ''] = email.split('@');
    if (!domain) return '***';
    return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

export function maskPhoneValue(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 4) return '****';
    return `+****${digits.slice(-4)}`;
}

export interface ContactChangeNoticeParams {
    userId: string;
    /** DB role (CUSTOMER | VENDOR ...) */
    role: string;
    name?: string | null;
    field: ContactChangeNoticeField;
    source: ContactChangeNoticeSource;
    /** The contacts that were valid BEFORE the change (the ones that must be alerted). */
    oldEmail?: string | null;
    oldPhone?: string | null;
    oldCountryCode?: string | null;
    /** The new value of the changed field (only a masked form is ever sent). */
    newValue: string;
    /** Set to false to skip the in-app notification (default true). */
    inApp?: boolean;
}

/**
 * Post-change hardening shared by every path that replaces an email or a phone
 * (self-service change, account recovery, admin-approved merchant change):
 *   - revokes sessions so a stolen session cannot survive the change,
 *   - pauses withdrawals for 12 hours,
 *   - alerts the OLD contacts (email, WhatsApp and in-app) so the real owner can react.
 */
@Injectable()
export class ContactSecurityService {
    private readonly logger = new Logger(ContactSecurityService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly emailChannel: EmailChannelService,
        private readonly whatsapp: WhatsAppChannelService,
        private readonly notifications: NotificationsService,
    ) {}

    /**
     * @param keepSessionToken the caller's own session token (kept alive); omit to revoke ALL sessions.
     */
    async protectAfterContactChange(
        userId: string,
        opts?: { keepSessionToken?: string | null },
    ): Promise<{ sessionsRevoked: number; frozenUntil: Date }> {
        const keep = opts?.keepSessionToken?.trim();
        const { count } = await this.prisma.session.deleteMany({
            where: keep ? { userId, token: { not: keep } } : { userId },
        });

        const target = new Date(Date.now() + CONTACT_CHANGE_FREEZE_MS);
        const current = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { withdrawalsFrozenUntil: true },
        });
        // Never shorten a longer freeze that is already in place (e.g. the 30-day LOST_BOTH freeze).
        const frozenUntil =
            current?.withdrawalsFrozenUntil && current.withdrawalsFrozenUntil > target
                ? current.withdrawalsFrozenUntil
                : target;
        await this.prisma.user.update({
            where: { id: userId },
            data: { withdrawalsFrozenUntil: frozenUntil },
        });

        return { sessionsRevoked: count, frozenUntil };
    }

    /** Best-effort: never throws, a failed alert must not undo a legitimate change. */
    async notifyOldContacts(params: ContactChangeNoticeParams): Promise<{
        email: boolean;
        whatsapp: boolean;
        inApp: boolean;
    }> {
        const result = { email: false, whatsapp: false, inApp: false };
        const isEmail = params.field === 'email';
        const maskedNew = isEmail ? maskEmailValue(params.newValue) : maskPhoneValue(params.newValue);
        const name = params.name?.trim() || 'مستخدم';
        const changedAt = new Date();

        if (params.oldEmail) {
            try {
                const res = await this.emailChannel.sendContactChangeNotice({
                    to: params.oldEmail,
                    name,
                    field: params.field,
                    source: params.source,
                    maskedNewValue: maskedNew,
                    changedAt,
                    language: 'ar',
                });
                result.email = res.sent;
            } catch (err) {
                this.logger.warn(
                    `Contact-change email alert failed for ${params.userId}: ${err instanceof Error ? err.message : err}`,
                );
            }
        }

        const oldPhone = params.oldPhone
            ? resolveUserPhone(params.oldPhone, params.oldCountryCode ?? undefined)
            : null;
        if (oldPhone) {
            try {
                const family =
                    params.role === 'VENDOR' || params.role === 'MERCHANT'
                        ? 'txn_account_access_merchant'
                        : 'txn_account_access_customer';
                const detail = isEmail
                    ? `تم تغيير البريد الإلكتروني المرتبط بحسابك إلى ${maskedNew}. إن لم تكن أنت، تواصل مع الدعم فوراً.`
                    : `تم تغيير رقم الجوال المرتبط بحسابك إلى ${maskedNew}. إن لم تكن أنت، تواصل مع الدعم فوراً.`;
                const res = await this.whatsapp.sendByFamily(family, {
                    phone: oldPhone,
                    language: 'ar',
                    fields: { name, status_detail: detail },
                    logContext: { recipientUserId: params.userId },
                });
                result.whatsapp = res.sent;
            } catch (err) {
                this.logger.warn(
                    `Contact-change WhatsApp alert failed for ${params.userId}: ${err instanceof Error ? err.message : err}`,
                );
            }
        }

        if (params.inApp === false) return result;

        try {
            const whatAr = isEmail ? 'البريد الإلكتروني' : 'رقم الجوال';
            const whatEn = isEmail ? 'email address' : 'phone number';
            const created = await this.notifications.notifyUser(params.userId, params.role, {
                titleAr: `تم تغيير ${whatAr}`,
                titleEn: `Your ${whatEn} was changed`,
                messageAr: `تم تغيير ${whatAr} المرتبط بحسابك. إن لم تكن أنت، تواصل مع الدعم فوراً.`,
                messageEn: `The ${whatEn} linked to your account was changed. If this was not you, contact support immediately.`,
                type: 'alert',
                metadata: { type: 'CONTACT_CHANGED', field: params.field, source: params.source },
            });
            result.inApp = Boolean(created);
        } catch (err) {
            this.logger.warn(
                `Contact-change in-app alert failed for ${params.userId}: ${err instanceof Error ? err.message : err}`,
            );
        }

        return result;
    }
}
