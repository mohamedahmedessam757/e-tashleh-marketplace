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

/** Roles that must prove ownership of their email after registration. */
const VERIFIABLE_ROLES = ['CUSTOMER', 'VENDOR'] as const;

export interface EmailVerificationContext {
    ip?: string | null;
    userAgent?: string | null;
}

@Injectable()
export class EmailVerificationService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly otpService: OtpService,
        private readonly auditLogs: AuditLogsService,
    ) {}

    private async loadVerifiableUser(userId: string) {
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        if (!(VERIFIABLE_ROLES as readonly string[]).includes(user.role)) {
            throw new ForbiddenException('Email verification is available for customers and merchants only');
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
        ctx?: EmailVerificationContext,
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

    /**
     * Sends a code to the email CURRENTLY stored for the account. The address is never
     * taken from the request, so it cannot be used to spam or probe arbitrary mailboxes.
     */
    async send(userId: string, language: 'ar' | 'en' = 'ar', ctx?: EmailVerificationContext) {
        const user = await this.loadVerifiableUser(userId);

        if (user.emailVerifiedAt) {
            throw new ConflictException({
                statusCode: 409,
                code: 'EMAIL_ALREADY_VERIFIED',
                message: 'Your email is already verified.',
                messageAr: 'بريدك الإلكتروني موثّق بالفعل.',
            });
        }

        const result = await this.otpService.issueAndSend({
            channel: 'email',
            purpose: OtpPurpose.EMAIL_VERIFY,
            audience: user.role === 'VENDOR' ? 'vendor' : 'customer',
            email: user.email,
            name: user.name ?? undefined,
            role: user.role,
            language,
        });

        if (!result.sent) {
            await this.logSecurity(user, 'EMAIL_VERIFY_SEND_FAILED', false, ctx);
            throw new BadRequestException({
                statusCode: 400,
                code: 'EMAIL_SEND_FAILED',
                message: 'Failed to send the verification email. Please try again shortly.',
                messageAr: 'تعذّر إرسال رسالة التوثيق. حاول مرة أخرى بعد قليل.',
            });
        }

        await this.logSecurity(user, 'EMAIL_VERIFY_SENT', true, ctx);
        return {
            success: true,
            channel: 'email' as const,
            expiresInMinutes: result.expiresInMinutes,
        };
    }

    async confirm(userId: string, code: string, ctx?: EmailVerificationContext) {
        const user = await this.loadVerifiableUser(userId);

        if (user.emailVerifiedAt) {
            return { success: true, emailVerifiedAt: user.emailVerifiedAt };
        }

        try {
            await this.otpService.verify({
                channel: 'email',
                purpose: OtpPurpose.EMAIL_VERIFY,
                email: user.email,
                code,
            });
        } catch (err) {
            await this.logSecurity(user, 'EMAIL_VERIFY_FAILED', false, ctx);
            throw err;
        }

        const verifiedAt = new Date();
        // Guard against the email being changed between "send" and "confirm".
        const { count } = await this.prisma.user.updateMany({
            where: { id: user.id, email: user.email, emailVerifiedAt: null },
            data: { emailVerifiedAt: verifiedAt },
        });
        if (count === 0) {
            const fresh = await this.prisma.user.findUnique({
                where: { id: user.id },
                select: { emailVerifiedAt: true },
            });
            if (fresh?.emailVerifiedAt) {
                return { success: true, emailVerifiedAt: fresh.emailVerifiedAt };
            }
            throw new BadRequestException({
                statusCode: 400,
                code: 'EMAIL_CHANGED',
                message: 'Your email changed during verification. Please request a new code.',
                messageAr: 'تغيّر بريدك أثناء التوثيق. اطلب رمزًا جديدًا.',
            });
        }

        await this.logSecurity(user, 'EMAIL_VERIFY_SUCCESS', true, ctx);
        await this.auditLogs
            .logAction({
                action: 'EMAIL_VERIFIED',
                entity: 'USER',
                actorType: this.actorType(user.role),
                actorId: user.id,
                actorName: user.name ?? undefined,
                reason: 'Email ownership confirmed by OTP',
                metadata: { email: user.email, ipAddress: ctx?.ip, userAgent: ctx?.userAgent },
            })
            .catch(() => undefined);

        return { success: true, emailVerifiedAt: verifiedAt };
    }
}
