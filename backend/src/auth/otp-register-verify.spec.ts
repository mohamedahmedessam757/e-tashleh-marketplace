import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { OtpService } from './otp.service';
import { OtpPurpose } from './otp-purpose';

const PHONE = '+971525700525';
const EMAIL = 'store@example.com';

function build() {
    const prisma = {
        otpChallenge: {
            count: jest.fn(async () => 0),
            deleteMany: jest.fn(async () => ({ count: 0 })),
            create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => data),
            findFirst: jest.fn(async (_args?: { where?: any }) => null as { id: string; email?: string | null } | null),
        },
    };
    const service = new OtpService(
        prisma as any,
        { sendOtp: jest.fn() } as any,
        { enabled: false } as any,
        { sendOtp: jest.fn() } as any,
        { enabled: false } as any,
    );
    return { service, prisma };
}

describe('registration OTP gate', () => {
    beforeEach(() => jest.clearAllMocks());

    it('stores email with a WhatsApp registration challenge', async () => {
        const { service, prisma } = build();
        await service.issueAndSend({
            channel: 'whatsapp',
            purpose: OtpPurpose.REGISTER,
            audience: 'vendor',
            phone: PHONE,
            email: 'Store@Example.com',
        });

        expect(prisma.otpChallenge.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                channel: 'whatsapp',
                purpose: OtpPurpose.REGISTER,
                phone: PHONE,
                email: EMAIL,
            }),
        });
    });

    it('does not store email on a WhatsApp login challenge', async () => {
        const { service, prisma } = build();
        await service.issueAndSend({
            channel: 'whatsapp',
            purpose: OtpPurpose.LOGIN,
            audience: 'vendor',
            phone: PHONE,
            email: EMAIL,
        });

        expect(prisma.otpChallenge.create).toHaveBeenCalledWith({
            data: expect.objectContaining({
                channel: 'whatsapp',
                purpose: OtpPurpose.LOGIN,
                phone: PHONE,
                email: null,
            }),
        });
    });

    it('accepts a recent WhatsApp registration verified with the same phone and email', async () => {
        const { service, prisma } = build();
        prisma.otpChallenge.findFirst.mockImplementation(async ({ where }: any) => {
            const emailOk = where.OR?.some((clause: { email: string | null }) => clause.email === EMAIL);
            if (where.phone === PHONE && emailOk) return { id: 'otp-1', email: EMAIL };
            return null;
        });

        await expect(service.assertRegisterVerified(PHONE, EMAIL, 'whatsapp')).resolves.toBeUndefined();
    });

    it('accepts a legacy WhatsApp registration whose stored email is null', async () => {
        const { service, prisma } = build();
        prisma.otpChallenge.findFirst.mockImplementation(async ({ where }: any) => {
            const acceptsLegacy = where.OR?.some((clause: { email: string | null }) => clause.email === null);
            if (where.phone === PHONE && acceptsLegacy) return { id: 'otp-legacy', email: null };
            return null;
        });

        await expect(service.assertRegisterVerified(PHONE, EMAIL, 'whatsapp')).resolves.toBeUndefined();
    });

    it('rejects WhatsApp registration when the phone or email does not match', async () => {
        const { service, prisma } = build();
        prisma.otpChallenge.findFirst.mockImplementation(async () => null);

        await expect(
            service.assertRegisterVerified('+971500000000', EMAIL, 'whatsapp'),
        ).rejects.toBeInstanceOf(UnauthorizedException);
        await expect(
            service.assertRegisterVerified(PHONE, 'other@example.com', 'whatsapp'),
        ).rejects.toBeInstanceOf(UnauthorizedException);

        expect(prisma.otpChallenge.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    channel: 'whatsapp',
                    phone: PHONE,
                    OR: [{ email: 'other@example.com' }, { email: null }],
                }),
            }),
        );
    });

    it('still accepts email registration by the verified email', async () => {
        const { service, prisma } = build();
        prisma.otpChallenge.findFirst.mockImplementation(async ({ where }: any) => {
            if (where.channel === 'email' && where.email === EMAIL) return { id: 'otp-email' };
            return null;
        });

        await expect(service.assertRegisterVerified(PHONE, 'Store@Example.com', 'email')).resolves.toBeUndefined();
        expect(prisma.otpChallenge.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    channel: 'email',
                    email: EMAIL,
                }),
            }),
        );
    });
});
