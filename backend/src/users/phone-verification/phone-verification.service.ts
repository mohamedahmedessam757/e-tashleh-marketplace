import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { ActorType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from '../../auth/otp.service';
import { OtpPurpose } from '../../auth/otp-purpose';
import { AuditLogsService } from '../../audit-logs/audit-logs.service';

/** Roles that must prove ownership of their phone after registration. */
const VERIFIABLE_ROLES = ['CUSTOMER', 'VENDOR'] as const;

export interface PhoneVerificationContext {
    ip?: string | null;
    userAgent?: string | null;
}

/**
 * Post-registration proof that the account holder controls the phone on file (WhatsApp OTP).
 * Account recovery ("lost email") and contact changes ("change email") only trust a phone that
 * went through this proof.
 */
@Injectable()
export class PhoneVerificationService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly otpService: OtpService,
        private readonly auditLogs: AuditLogsService,
    ) {}

    private async loadVerifiableUser(userId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        if (!(VERIFIABLE_ROLES as readonly string[]).includes(user.role)) {
            throw new ForbiddenException('Phone verification is available for customers and merchants only');
        }
        return user;
    }

    private actorType(role: string): ActorType {
        return role === 'VENDOR' ? ActorType.VENDOR : ActorType.CUSTOMER;
    }

    private async logSecurity(
        user: { id: string; email: string },
        action: string,
        isSuccess: boolean,
        ctx?: PhoneVerificationContext,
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

    /** Sends a WhatsApp code to the phone CURRENTLY stored for the account (never client supplied). */
    async send(userId: string, language: 'ar' | 'en' = 'ar', ctx?: PhoneVerificationContext) {
        const user = await this.loadVerifiableUser(userId);

        if (!user.phone) {
            throw new BadRequestException({
                statusCode: 400,
                code: 'PHONE_MISSING',
                message: 'No phone number is registered on this account.',
                messageAr: 'لا يوجد رقم جوال مسجّل على هذا الحساب.',
            });
        }
        if (user.phoneVerifiedAt) {
            throw new ConflictException({
                statusCode: 409,
                code: 'PHONE_ALREADY_VERIFIED',
                message: 'Your phone number is already verified.',
                messageAr: 'رقم جوالك موثّق بالفعل.',
            });
        }

        const result = await this.otpService.issueAndSend({
            channel: 'whatsapp',
            purpose: OtpPurpose.PHONE_VERIFY,
            audience: user.role === 'VENDOR' ? 'vendor' : 'customer',
            phone: user.phone,
            name: user.name ?? undefined,
            role: user.role,
            language,
        });

        if (!result.sent) {
            await this.logSecurity(user, 'PHONE_VERIFY_SEND_FAILED', false, ctx);
            throw new BadRequestException({
                statusCode: 400,
                code: 'PHONE_SEND_FAILED',
                message: 'Failed to send the WhatsApp code. Please try again shortly.',
                messageAr: 'تعذّر إرسال رمز واتساب. حاول مرة أخرى بعد قليل.',
            });
        }

        await this.logSecurity(user, 'PHONE_VERIFY_SENT', true, ctx);
        return {
            success: true,
            channel: 'whatsapp' as const,
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async confirm(userId: string, code: string, ctx?: PhoneVerificationContext) {
        const user = await this.loadVerifiableUser(userId);

        if (user.phoneVerifiedAt) {
            return { success: true, phoneVerifiedAt: user.phoneVerifiedAt };
        }
        if (!user.phone) {
            throw new BadRequestException({
                statusCode: 400,
                code: 'PHONE_MISSING',
                message: 'No phone number is registered on this account.',
                messageAr: 'لا يوجد رقم جوال مسجّل على هذا الحساب.',
            });
        }

        try {
            await this.otpService.verify({
                channel: 'whatsapp',
                purpose: OtpPurpose.PHONE_VERIFY,
                phone: user.phone,
                code,
            });
        } catch (err) {
            await this.logSecurity(user, 'PHONE_VERIFY_FAILED', false, ctx);
            throw err;
        }

        const verifiedAt = new Date();
        // Guard against the phone being changed between "send" and "confirm".
        const { count } = await this.prisma.user.updateMany({
            where: { id: user.id, phone: user.phone, phoneVerifiedAt: null },
            data: { phoneVerifiedAt: verifiedAt },
        });
        if (count === 0) {
            const fresh = await this.prisma.user.findUnique({
                where: { id: user.id },
                select: { phoneVerifiedAt: true },
            });
            if (fresh?.phoneVerifiedAt) {
                return { success: true, phoneVerifiedAt: fresh.phoneVerifiedAt };
            }
            throw new BadRequestException({
                statusCode: 400,
                code: 'PHONE_CHANGED',
                message: 'Your phone number changed during verification. Please request a new code.',
                messageAr: 'تغيّر رقم جوالك أثناء التوثيق. اطلب رمزًا جديدًا.',
            });
        }

        await this.logSecurity(user, 'PHONE_VERIFY_SUCCESS', true, ctx);
        await this.auditLogs
            .logAction({
                action: 'PHONE_VERIFIED',
                entity: 'USER',
                actorType: this.actorType(user.role),
                actorId: user.id,
                actorName: user.name ?? undefined,
                reason: 'Phone ownership confirmed by WhatsApp OTP',
                metadata: { phone: user.phone, ipAddress: ctx?.ip, userAgent: ctx?.userAgent },
            })
            .catch(() => undefined);

        return { success: true, phoneVerifiedAt: verifiedAt };
    }
}
