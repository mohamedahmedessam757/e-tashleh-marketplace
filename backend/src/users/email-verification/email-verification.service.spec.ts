import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { EmailVerificationService } from './email-verification.service';
import { OtpPurpose } from '../../auth/otp-purpose';

type UserRow = {
    id: string;
    email: string;
    name: string;
    role: string;
    emailVerifiedAt: Date | null;
};

function build(user: UserRow | null, opts?: { sent?: boolean; verifyError?: Error; updateCount?: number }) {
    const prisma = {
        user: {
            findUnique: jest.fn(async () => user),
            updateMany: jest.fn(async () => ({ count: opts?.updateCount ?? 1 })),
        },
        securityLog: { create: jest.fn(async () => ({})) },
    };
    const otp = {
        issueAndSend: jest.fn(async () => ({ sent: opts?.sent ?? true, channel: 'email', expiresInMinutes: 3 })),
        verify: jest.fn(async () => {
            if (opts?.verifyError) throw opts.verifyError;
            return { verified: true };
        }),
    };
    const audit = { logAction: jest.fn(async () => ({})) };
    const service = new EmailVerificationService(prisma as any, otp as any, audit as any);
    return { service, prisma, otp, audit };
}

const customer: UserRow = {
    id: 'u1',
    email: 'user@example.com',
    name: 'User',
    role: 'CUSTOMER',
    emailVerifiedAt: null,
};

describe('EmailVerificationService', () => {
    beforeEach(() => jest.clearAllMocks());

    it('sends the OTP to the email stored on the account (never client supplied)', async () => {
        const { service, otp } = build(customer);
        const res = await service.send('u1', 'ar');
        expect(res.success).toBe(true);
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: 'email',
                purpose: OtpPurpose.EMAIL_VERIFY,
                email: 'user@example.com',
                audience: 'customer',
            }),
        );
    });

    it('uses the vendor audience for merchants', async () => {
        const { service, otp } = build({ ...customer, role: 'VENDOR' });
        await service.send('u1');
        expect(otp.issueAndSend).toHaveBeenCalledWith(expect.objectContaining({ audience: 'vendor' }));
    });

    it('rejects staff roles', async () => {
        const { service } = build({ ...customer, role: 'ADMIN' });
        await expect(service.send('u1')).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses to re-send when already verified', async () => {
        const { service, otp } = build({ ...customer, emailVerifiedAt: new Date() });
        await expect(service.send('u1')).rejects.toBeInstanceOf(ConflictException);
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('fails clearly when the email could not be delivered', async () => {
        const { service } = build(customer, { sent: false });
        await expect(service.send('u1')).rejects.toMatchObject({ response: { code: 'EMAIL_SEND_FAILED' } });
    });

    it('marks the email verified after a correct code', async () => {
        const { service, prisma, otp } = build(customer);
        const res = await service.confirm('u1', '123456');
        expect(res.success).toBe(true);
        expect(otp.verify).toHaveBeenCalledWith(
            expect.objectContaining({ channel: 'email', purpose: OtpPurpose.EMAIL_VERIFY, email: 'user@example.com' }),
        );
        expect(prisma.user.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: { id: 'u1', email: 'user@example.com', emailVerifiedAt: null },
            }),
        );
    });

    it('does not mark verified when the code is wrong', async () => {
        const { service, prisma } = build(customer, { verifyError: new BadRequestException('Invalid OTP') });
        await expect(service.confirm('u1', '000000')).rejects.toBeInstanceOf(BadRequestException);
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });

    it('is idempotent for an already verified account', async () => {
        const at = new Date();
        const { service, otp } = build({ ...customer, emailVerifiedAt: at });
        const res = await service.confirm('u1', '123456');
        expect(res.emailVerifiedAt).toBe(at);
        expect(otp.verify).not.toHaveBeenCalled();
    });

    it('rejects when the email changed between send and confirm', async () => {
        const { service } = build(customer, { updateCount: 0 });
        // findUnique returns the same unverified row on the re-check
        await expect(service.confirm('u1', '123456')).rejects.toMatchObject({
            response: { code: 'EMAIL_CHANGED' },
        });
    });
});
