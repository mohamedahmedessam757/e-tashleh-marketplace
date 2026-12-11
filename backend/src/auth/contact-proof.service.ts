import { BadRequestException, Injectable } from '@nestjs/common';
import { OtpService } from './otp.service';
import { OtpChannel, OtpPurpose } from './otp-purpose';
import { maskEmailValue, maskPhoneValue } from './contact-security.service';

export type ContactField = 'email' | 'phone';

export interface ContactProofSubject {
    id: string;
    role: string;
    name?: string | null;
    email: string;
    phone?: string | null;
    emailVerifiedAt?: Date | null;
    phoneVerifiedAt?: Date | null;
}

/**
 * Step-up proof required BEFORE a login contact can be changed:
 *   change PHONE -> OTP to the account's VERIFIED EMAIL
 *   change EMAIL -> OTP to the account's VERIFIED PHONE (WhatsApp)
 * so a stolen session alone can never re-bind the account to contacts the attacker controls.
 */
@Injectable()
export class ContactProofService {
    constructor(private readonly otpService: OtpService) {}

    channelFor(field: ContactField): OtpChannel {
        return field === 'phone' ? 'email' : 'whatsapp';
    }

    /** Throws a structured 400 when the other channel is missing or not verified yet. */
    assertProofAvailable(user: ContactProofSubject, field: ContactField): void {
        if (field === 'phone') {
            if (!user.emailVerifiedAt) {
                throw new BadRequestException({
                    statusCode: 400,
                    code: 'CONTACT_PROOF_EMAIL_NOT_VERIFIED',
                    message:
                        'To change your phone number you must first verify your email. Verify it from the banner at the top of the page, then try again.',
                    messageAr:
                        'لتغيير رقم الجوال يجب أولاً توثيق بريدك الإلكتروني. وثّق بريدك من التنبيه أعلى الصفحة ثم أعد المحاولة.',
                });
            }
            return;
        }
        if (!user.phone || !user.phoneVerifiedAt) {
            throw new BadRequestException({
                statusCode: 400,
                code: 'CONTACT_PROOF_PHONE_NOT_VERIFIED',
                message:
                    'To change your email you must first verify your phone number. Verify it from the banner at the top of the page, then try again.',
                messageAr:
                    'لتغيير البريد الإلكتروني يجب أولاً توثيق رقم جوالك. وثّق جوالك من التنبيه أعلى الصفحة ثم أعد المحاولة.',
            });
        }
    }

    async send(
        user: ContactProofSubject,
        field: ContactField,
        language: 'ar' | 'en' = 'ar',
    ): Promise<{ success: true; channel: OtpChannel; maskedTarget: string; expiresInMinutes: number }> {
        this.assertProofAvailable(user, field);
        const channel = this.channelFor(field);
        const audience = user.role === 'VENDOR' ? 'vendor' : 'customer';

        const result = await this.otpService.issueAndSend({
            channel,
            purpose: OtpPurpose.CONTACT_CHANGE_PROOF,
            audience,
            // Always the contact ON FILE — never a client-supplied value.
            email: channel === 'email' ? user.email : undefined,
            phone: channel === 'whatsapp' ? (user.phone ?? undefined) : undefined,
            name: user.name ?? undefined,
            role: user.role,
            language,
            metadata: { field, userId: user.id },
        });

        if (!result.sent) {
            throw new BadRequestException({
                statusCode: 400,
                code: 'CONTACT_PROOF_SEND_FAILED',
                message: 'Failed to send the verification code. Please try again shortly.',
                messageAr: 'تعذّر إرسال رمز التحقق. حاول مرة أخرى بعد قليل.',
            });
        }

        return {
            success: true,
            channel,
            maskedTarget:
                channel === 'email' ? maskEmailValue(user.email) : maskPhoneValue(user.phone ?? ''),
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async verify(user: ContactProofSubject, field: ContactField, code: string): Promise<void> {
        this.assertProofAvailable(user, field);
        const channel = this.channelFor(field);
        await this.otpService.verify({
            channel,
            purpose: OtpPurpose.CONTACT_CHANGE_PROOF,
            code,
            email: channel === 'email' ? user.email : undefined,
            phone: channel === 'whatsapp' ? (user.phone ?? undefined) : undefined,
        });
    }
}
