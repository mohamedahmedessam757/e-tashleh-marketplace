import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { ContactChangeService } from './contact-change.service';
import { OtpPurpose } from '../../auth/otp-purpose';
import { emailAlreadyRegisteredError } from '../users.service';

const customer = {
    id: 'u1',
    role: 'CUSTOMER',
    name: 'Sara',
    email: 'sara@example.com',
    phone: '+966500000001',
    countryCode: 'SA',
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: new Date(),
};

function build(opts?: { proofError?: Error; dupEmail?: boolean }) {
    const prisma = {
        user: {
            findUnique: jest.fn(async () => customer),
            update: jest.fn(async ({ data }: any) => ({ ...customer, ...data })),
        },
        securityLog: {
            count: jest.fn(async () => 0),
            create: jest.fn(async () => ({})),
        },
    };
    const otp = {
        issueAndSend: jest.fn(async () => ({ sent: true, channel: 'whatsapp', expiresInMinutes: 3 })),
        verify: jest.fn(async () => ({ verified: true })),
    };
    const audit = { logAction: jest.fn(async () => ({})) };
    const users = {
        assertEmailAvailable: jest.fn(async () => {
            if (opts?.dupEmail) throw emailAlreadyRegisteredError();
        }),
        assertPhoneAvailable: jest.fn(async () => undefined),
    };
    const proof = {
        send: jest.fn(async () => ({ success: true, channel: 'email', maskedTarget: 'sa***@example.com', expiresInMinutes: 3 })),
        verify: jest.fn(async () => {
            if (opts?.proofError) throw opts.proofError;
        }),
    };
    const security = {
        protectAfterContactChange: jest.fn(async () => ({ sessionsRevoked: 2, frozenUntil: new Date() })),
        notifyOldContacts: jest.fn(async () => ({ email: true, whatsapp: true, inApp: true })),
    };
    const service = new ContactChangeService(
        prisma as any,
        otp as any,
        audit as any,
        users as any,
        proof as any,
        security as any,
    );
    return { service, prisma, otp, users, proof, security };
}

describe('ContactChangeService (customer)', () => {
    beforeEach(() => jest.clearAllMocks());

    it('sendProof delegates to the other-channel proof service and logs it', async () => {
        const { service, proof, prisma } = build();
        await service.sendProof('u1', 'phone', 'ar', { ip: '1.1.1.1' });
        expect(proof.send).toHaveBeenCalledWith(customer, 'phone', 'ar');
        expect(prisma.securityLog.create).toHaveBeenCalledWith(
            expect.objectContaining({ data: expect.objectContaining({ action: 'CONTACT_CHANGE_PROOF_SENT' }) }),
        );
    });

    it('init verifies the proof BEFORE sending anything to the new contact', async () => {
        const { service, proof, otp } = build();
        await service.init('u1', 'phone', '0599998888', '123456');
        expect(proof.verify).toHaveBeenCalledWith(customer, 'phone', '123456');
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({ purpose: OtpPurpose.PROFILE_CHANGE, channel: 'whatsapp' }),
        );
        const proofOrder = (proof.verify as jest.Mock).mock.invocationCallOrder[0];
        const sendOrder = (otp.issueAndSend as jest.Mock).mock.invocationCallOrder[0];
        expect(proofOrder).toBeLessThan(sendOrder);
    });

    it('init refuses (and sends nothing) when the proof is wrong', async () => {
        const { service, otp, prisma } = build({ proofError: new Error('Invalid OTP') });
        await expect(service.init('u1', 'email', 'new@example.com', '000000')).rejects.toThrow('Invalid OTP');
        expect(otp.issueAndSend).not.toHaveBeenCalled();
        const actions = (prisma.securityLog.create as jest.Mock).mock.calls.map((c: any) => c[0].data.action);
        expect(actions).toContain('CONTACT_CHANGE_PROOF_FAILED');
    });

    it('init rejects an email that is already registered (case-insensitive gate)', async () => {
        const { service, proof, otp, users } = build({ dupEmail: true });
        await expect(service.init('u1', 'email', 'TAKEN@example.com', '123456')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'EMAIL_ALREADY_REGISTERED' }),
        });
        expect(users.assertEmailAvailable).toHaveBeenCalledWith('taken@example.com', 'u1');
        expect(proof.verify).not.toHaveBeenCalled();
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('verify adopts the new phone as VERIFIED, revokes other sessions and alerts the old contacts', async () => {
        const { service, prisma, security } = build();
        await service.verify('u1', 'phone', '0599998888', '654321', { sessionToken: 'tok' });
        const data = (prisma.user.update as jest.Mock).mock.calls[0][0] as any;
        expect(data.data.phone).toBeDefined();
        expect(data.data.phoneVerifiedAt).toBeInstanceOf(Date);
        expect(security.protectAfterContactChange).toHaveBeenCalledWith('u1', { keepSessionToken: 'tok' });
        expect(security.notifyOldContacts).toHaveBeenCalledWith(
            expect.objectContaining({
                field: 'phone',
                source: 'SELF',
                oldEmail: 'sara@example.com',
                oldPhone: '+966500000001',
            }),
        );
        const actions = (prisma.securityLog.create as jest.Mock).mock.calls.map((c: any) => c[0].data.action);
        expect(actions).toContain('CONTACT_CHANGE_SUCCESS');
    });

    it('verify of an email marks the email verified', async () => {
        const { service, prisma } = build();
        await service.verify('u1', 'email', 'New@Example.com', '654321');
        const call = (prisma.user.update as jest.Mock).mock.calls[0][0] as any;
        expect(call.data.email).toBe('new@example.com');
        expect(call.data.emailVerifiedAt).toBeInstanceOf(Date);
    });
});
