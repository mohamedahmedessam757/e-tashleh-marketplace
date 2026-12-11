import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { RecoveryService } from './recovery.service';
import { OtpPurpose } from './otp-purpose';

const baseUser = {
    id: 'u1',
    role: 'CUSTOMER',
    name: 'Sara',
    email: 'sara@example.com',
    phone: '+966500000001',
    countryCode: 'SA',
    emailVerifiedAt: null as Date | null,
    phoneVerifiedAt: null as Date | null,
};

function build(user: typeof baseUser) {
    const prisma = {
        user: {
            update: jest.fn(async () => ({})),
            findUnique: jest.fn(async () => ({ id: user.id })),
        },
        accountRecoveryRequest: { create: jest.fn(async () => ({})) },
        securityLog: { create: jest.fn(async () => ({})) },
    };
    const otp = {
        issueAndSend: jest.fn(async () => ({ sent: true, channel: 'email', expiresInMinutes: 3 })),
        verify: jest.fn(async () => ({ verified: true })),
        assertRecoveryProofVerified: jest.fn(async () => undefined),
    };
    const usersService = {
        findByEmail: jest.fn(async () => user),
        findByPhone: jest.fn(async () => user),
        assertPhoneAvailable: jest.fn(async () => undefined),
        assertEmailAvailable: jest.fn(async () => undefined),
    };
    const audit = { logAction: jest.fn(async () => ({})) };
    const contactSecurity = {
        protectAfterContactChange: jest.fn(async () => ({ sessionsRevoked: 3, frozenUntil: new Date() })),
        notifyOldContacts: jest.fn(async () => ({ email: true, whatsapp: true, inApp: true })),
    };
    const service = new RecoveryService(
        prisma as any,
        {} as any,
        audit as any,
        {} as any,
        otp as any,
        usersService as any,
        {} as any,
        contactSecurity as any,
    );
    return { service, prisma, otp, usersService, contactSecurity, audit };
}

describe('RecoveryService — only VERIFIED channels may be used to recover an account', () => {
    beforeEach(() => jest.clearAllMocks());

    it('lost phone: refuses to OTP an email that was never verified', async () => {
        const { service, otp } = build(baseUser);
        await expect(service.lostPhoneStart('sara@example.com', 'customer')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'RECOVERY_EMAIL_NOT_VERIFIED' }),
        });
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('lost phone: sends the proof OTP to a verified email', async () => {
        const { service, otp } = build({ ...baseUser, emailVerifiedAt: new Date() });
        const res = await service.lostPhoneStart('sara@example.com', 'customer');
        expect(res.otpSent).toBe(true);
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({ channel: 'email', purpose: OtpPurpose.RECOVERY_PROOF }),
        );
    });

    it('lost email: refuses to WhatsApp a phone that was never verified', async () => {
        const { service, otp } = build({ ...baseUser, emailVerifiedAt: new Date() });
        await expect(service.lostEmailStart('+966500000001', 'customer')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'RECOVERY_PHONE_NOT_VERIFIED' }),
        });
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('lost email: sends the proof OTP to a verified phone', async () => {
        const { service, otp } = build({ ...baseUser, phoneVerifiedAt: new Date() });
        const res = await service.lostEmailStart('+966500000001', 'customer');
        expect(res.otpSent).toBe(true);
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({ channel: 'whatsapp', purpose: OtpPurpose.RECOVERY_PROOF }),
        );
    });

    it('lost phone: completing the recovery verifies the new phone, revokes sessions and alerts the old contacts', async () => {
        const user = { ...baseUser, emailVerifiedAt: new Date() };
        const { service, prisma, usersService, contactSecurity } = build(user);
        await service.lostPhoneConfirm('sara@example.com', '0599998888', '123456', 'customer', 'SA');

        expect(usersService.assertPhoneAvailable).toHaveBeenCalled();
        const update = (prisma.user.update as jest.Mock).mock.calls[0][0] as any;
        expect(update.data.phoneVerifiedAt).toBeInstanceOf(Date);
        expect(contactSecurity.protectAfterContactChange).toHaveBeenCalledWith('u1');
        expect(contactSecurity.notifyOldContacts).toHaveBeenCalledWith(
            expect.objectContaining({
                field: 'phone',
                source: 'RECOVERY',
                oldPhone: '+966500000001',
                oldEmail: 'sara@example.com',
            }),
        );
    });

    it('lost email: completing the recovery revokes sessions, freezes and alerts the old email + phone', async () => {
        const user = { ...baseUser, phoneVerifiedAt: new Date() };
        const { service, prisma, contactSecurity } = build(user);
        await service.lostEmailConfirm('+966500000001', 'New@Example.com', '123456', 'customer');

        const update = (prisma.user.update as jest.Mock).mock.calls[0][0] as any;
        expect(update.data.email).toBe('new@example.com');
        expect(update.data.emailVerifiedAt).toBeInstanceOf(Date);
        expect(contactSecurity.protectAfterContactChange).toHaveBeenCalledWith('u1');
        expect(contactSecurity.notifyOldContacts).toHaveBeenCalledWith(
            expect.objectContaining({
                field: 'email',
                source: 'RECOVERY',
                oldEmail: 'sara@example.com',
                oldPhone: '+966500000001',
            }),
        );
    });
});
