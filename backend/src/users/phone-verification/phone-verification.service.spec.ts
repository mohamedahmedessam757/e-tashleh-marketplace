import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PhoneVerificationService } from './phone-verification.service';
import { OtpPurpose } from '../../auth/otp-purpose';

type UserRow = {
    id: string;
    email: string;
    phone: string | null;
    name: string;
    role: string;
    phoneVerifiedAt: Date | null;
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
        issueAndSend: jest.fn(async () => ({ sent: opts?.sent ?? true, channel: 'whatsapp', expiresInMinutes: 3 })),
        verify: jest.fn(async () => {
            if (opts?.verifyError) throw opts.verifyError;
            return { verified: true };
        }),
    };
    const audit = { logAction: jest.fn(async () => ({})) };
    return { service: new PhoneVerificationService(prisma as any, otp as any, audit as any), prisma, otp };
}

const customer: UserRow = {
    id: 'u1',
    email: 'user@example.com',
    phone: '+966500000001',
    name: 'User',
    role: 'CUSTOMER',
    phoneVerifiedAt: null,
};

describe('PhoneVerificationService', () => {
    beforeEach(() => jest.clearAllMocks());

    it('sends the WhatsApp code to the phone on file only', async () => {
        const { service, otp } = build(customer);
        await service.send('u1', 'ar');
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: 'whatsapp',
                purpose: OtpPurpose.PHONE_VERIFY,
                phone: '+966500000001',
            }),
        );
    });

    it('refuses staff roles, missing phones and already-verified phones', async () => {
        await expect(build({ ...customer, role: 'ADMIN' }).service.send('u1')).rejects.toBeInstanceOf(
            ForbiddenException,
        );
        await expect(build({ ...customer, phone: null }).service.send('u1')).rejects.toBeInstanceOf(
            BadRequestException,
        );
        await expect(
            build({ ...customer, phoneVerifiedAt: new Date() }).service.send('u1'),
        ).rejects.toBeInstanceOf(ConflictException);
    });

    it('confirm stamps phoneVerifiedAt only if the phone did not change meanwhile', async () => {
        const { service, prisma } = build(customer);
        const res = await service.confirm('u1', '123456');
        expect(res.phoneVerifiedAt).toBeInstanceOf(Date);
        expect(prisma.user.updateMany).toHaveBeenCalledWith({
            where: { id: 'u1', phone: '+966500000001', phoneVerifiedAt: null },
            data: { phoneVerifiedAt: expect.any(Date) },
        });
    });

    it('confirm fails with PHONE_CHANGED when the phone was swapped mid-flow', async () => {
        const { service, prisma } = build(customer, { updateCount: 0 });
        (prisma.user.findUnique as jest.Mock)
            .mockImplementationOnce(async () => customer)
            .mockImplementationOnce(async () => ({ phoneVerifiedAt: null }));
        await expect(service.confirm('u1', '123456')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'PHONE_CHANGED' }),
        });
    });

    it('a wrong code never marks the phone verified', async () => {
        const { service, prisma } = build(customer, { verifyError: new Error('Invalid OTP') });
        await expect(service.confirm('u1', '000000')).rejects.toThrow('Invalid OTP');
        expect(prisma.user.updateMany).not.toHaveBeenCalled();
    });
});
