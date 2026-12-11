import type { OtpEmailBrand, OtpEmailContent, OtpEmailLanguage } from './otp-email.template';
import { shell } from './recovery-admin-email.template';

const GOLD_LIGHT = '#C9A84C';
const BRAND_AR = 'E-Tshaleh | إي تشليح';
const BRAND_EN = 'E-Tshaleh';

export type ContactChangeNoticeField = 'email' | 'phone';
export type ContactChangeNoticeSource = 'SELF' | 'RECOVERY' | 'ADMIN';

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Security alert sent to the OLD contact(s) whenever a login contact is changed, so the real
 * owner can react if the change was not made by them.
 */
export function buildContactChangeNoticeEmail(params: {
    name: string;
    field: ContactChangeNoticeField;
    source: ContactChangeNoticeSource;
    /** Masked representation of the new value (never the full value). */
    maskedNewValue: string;
    changedAt: Date;
    language?: OtpEmailLanguage;
    brand?: OtpEmailBrand;
}): OtpEmailContent {
    const lang = params.language ?? 'ar';
    const name = params.name.trim() || (lang === 'ar' ? 'مستخدم' : 'User');
    const siteUrl = params.brand?.siteUrl?.replace(/\/$/, '') || 'https://e-tashleh.net';
    const logoUrl = params.brand?.logoUrl || `${siteUrl}/logo.png`;
    const when = params.changedAt.toLocaleString(lang === 'ar' ? 'ar-SA' : 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
    const isEmail = params.field === 'email';
    const masked = escapeHtml(params.maskedNewValue);

    if (lang === 'en') {
        const what = isEmail ? 'email address' : 'phone number';
        const how =
            params.source === 'RECOVERY'
                ? 'through the account recovery process'
                : params.source === 'ADMIN'
                  ? 'after an administrator approved a change request'
                  : 'from your account settings';
        return {
            subject: `Security alert: your ${what} was changed — ${BRAND_EN}`,
            html: shell({
                dir: 'ltr',
                lang: 'en',
                siteUrl,
                logoUrl,
                title: `Your ${what} was changed`,
                greetingHtml: `Hello <strong style="color:${GOLD_LIGHT}">${escapeHtml(name)}</strong>,`,
                bodyHtml: `The ${what} linked to your account was changed ${how} on <strong>${escapeHtml(when)}</strong>. The new ${what} is <strong dir="ltr">${masked}</strong>. All other sessions were signed out and withdrawals are paused for 12 hours as a precaution.<br/><br/><strong>If this was not you</strong>, contact support immediately so we can secure your account.`,
                security:
                    'E-Tshaleh staff will never ask you for verification codes. If you did not make this change, contact support through official channels only.',
                footer: BRAND_EN,
                cta: 'Open E-Tshaleh',
            }),
            text: [
                `Hello ${name},`,
                '',
                `The ${what} linked to your account was changed ${how} on ${when}.`,
                `New ${what}: ${params.maskedNewValue}`,
                'All other sessions were signed out and withdrawals are paused for 12 hours as a precaution.',
                '',
                'If this was not you, contact support immediately.',
                siteUrl,
            ].join('\n'),
        };
    }

    const what = isEmail ? 'البريد الإلكتروني' : 'رقم الجوال';
    const how =
        params.source === 'RECOVERY'
            ? 'عبر استعادة الحساب'
            : params.source === 'ADMIN'
              ? 'بعد موافقة الإدارة على طلب التغيير'
              : 'من إعدادات حسابك';
    return {
        subject: `تنبيه أمني: تم تغيير ${what} — ${BRAND_AR}`,
        html: shell({
            dir: 'rtl',
            lang: 'ar',
            siteUrl,
            logoUrl,
            title: `تم تغيير ${what}`,
            greetingHtml: `مرحباً <strong style="color:${GOLD_LIGHT}">${escapeHtml(name)}</strong>،`,
            bodyHtml: `تم تغيير ${what} المرتبط بحسابك ${how} بتاريخ <strong>${escapeHtml(when)}</strong>. القيمة الجديدة: <strong dir="ltr">${masked}</strong>. تم إنهاء الجلسات الأخرى وإيقاف السحب مؤقتاً لمدة 12 ساعة كإجراء احترازي.<br/><br/><strong>إذا لم تكن أنت من قام بهذا التغيير</strong>، تواصل مع الدعم فوراً لحماية حسابك.`,
            security:
                'إدارة E-Tshaleh لن تطلب منك رموز التحقق أبداً. إذا لم تجرِ هذا التغيير، تواصل مع الدعم عبر القنوات الرسمية فقط.',
            footer: BRAND_AR,
            cta: 'فتح المنصة',
        }),
        text: [
            `مرحباً ${name}،`,
            '',
            `تم تغيير ${what} المرتبط بحسابك ${how} بتاريخ ${when}.`,
            `القيمة الجديدة: ${params.maskedNewValue}`,
            'تم إنهاء الجلسات الأخرى وإيقاف السحب مؤقتاً لمدة 12 ساعة كإجراء احترازي.',
            '',
            'إذا لم تكن أنت من قام بهذا التغيير، تواصل مع الدعم فوراً.',
            siteUrl,
        ].join('\n'),
    };
}
