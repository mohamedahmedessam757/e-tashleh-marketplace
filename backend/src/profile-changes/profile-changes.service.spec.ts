import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { ProfileChangesService } from './profile-changes.service';
import { OtpPurpose } from '../auth/otp-purpose';

const merchant = {
    id: 'm1',
    role: 'VENDOR',
    name: 'Store Owner',
    email: 'owner@store.com',
    phone: '+966500000009',
    countryCode: 'SA',
    emailVerifiedAt: new Date(),
    phoneVerifiedAt: new Date(),
};

function build(opts?: { proofError?: Error; metadata?: Record<string, unknown> | null }) {
    const prisma = {
        user: {
            findUnique: jest.fn(async () => merchant),
            update: jest.fn(async () => ({})),
            findMany: jest.fn(async () => []),
        },
        profileChangeRequest: {
            findFirst: jest.fn(async () => null),
            count: jest.fn(async () => 0),
            create: jest.fn(async ({ data }: any) => ({ id: 'r1', status: 'PENDING_REVIEW', ...data })),
            findUnique: jest.fn(async () => ({
                id: 'r1',
                userId: 'm1',
                field: 'email',
                newValue: 'new@store.com',
                status: 'PENDING_REVIEW',
                metadata: opts && 'metadata' in opts ? opts.metadata : { newValueVerified: true },
                user: merchant,
            })),
            update: jest.fn(async () => ({ id: 'r1' })),
        },
        securityLog: { create: jest.fn(async () => ({})) },
    };
    const otp = {
        issueAndSend: jest.fn(async () => ({ sent: true, channel: 'email', expiresInMinutes: 3 })),
        verify: jest.fn(async () => ({ verified: true })),
    };
    const notifications = {
        notifyUser: jest.fn(async () => ({})),
        create: jest.fn(async () => ({})),
    };
    const audit = { logAction: jest.fn(async () => ({})) };
    const users = {
        assertEmailAvailable: jest.fn(async () => undefined),
        assertPhoneAvailable: jest.fn(async () => undefined),
    };
    const proof = {
        send: jest.fn(async () => ({ success: true, channel: 'whatsapp', maskedTarget: '+****0009', expiresInMinutes: 3 })),
        verify: jest.fn(async () => {
            if (opts?.proofError) throw opts.proofError;
        }),
    };
    const security = {
        protectAfterContactChange: jest.fn(async () => ({ sessionsRevoked: 1, frozenUntil: new Date() })),
        notifyOldContacts: jest.fn(async () => ({ email: true, whatsapp: true, inApp: false })),
    };
    const service = new ProfileChangesService(
        prisma as any,
        otp as any,
        notifications as any,
        audit as any,
        users as any,
        proof as any,
        security as any,
    );
    // Supabase sync is an external call; it is covered by integration tests.
    (service as any).syncSupabaseAuth = jest.fn(async () => undefined);
    return { service, prisma, otp, users, proof, security };
}

describe('ProfileChangesService (merchant)', () => {
    beforeEach(() => jest.clearAllMocks());

    it('step 1 sends the proof through the OTHER verified channel and logs it', async () => {
        const { service, proof, prisma } = build();
        const res = await service.requestOtp('m1', 'email', 'ar');
        expect(proof.send).toHaveBeenCalledWith(merchant, 'email', 'ar');
        expect(res.sent).toBe(true);
        const actions = (prisma.securityLog.create as jest.Mock).mock.calls.map((c: any) => c[0].data.action);
        expect(actions).toContain('PROFILE_CHANGE_PROOF_SENT');
    });

    it('step 2 sends nothing to the new contact until the proof is verified', async () => {
        const { service, otp } = build({ proofError: new Error('Invalid OTP') });
        await expect(service.sendNewContactOtp('m1', 'email', 'new@store.com', '000000')).rejects.toThrow(
            'Invalid OTP',
        );
        expect(otp.issueAndSend).not.toHaveBeenCalled();
    });

    it('step 2 delivers the OTP to the NEW contact, not the current one', async () => {
        const { service, otp, users } = build();
        await service.sendNewContactOtp('m1', 'email', 'NEW@store.com', '123456');
        expect(users.assertEmailAvailable).toHaveBeenCalledWith('new@store.com', 'm1');
        expect(otp.issueAndSend).toHaveBeenCalledWith(
            expect.objectContaining({
                channel: 'email',
                purpose: OtpPurpose.PROFILE_CHANGE,
                email: 'new@store.com',
            }),
        );
    });

    it('step 3 verifies the new contact OTP and records that the new value is verified', async () => {
        const { service, otp, prisma } = build();
        await service.submitChangeRequest('m1', 'phone', '0599998888', '654321');
        expect(otp.verify).toHaveBeenCalledWith(
            expect.objectContaining({ channel: 'whatsapp', purpose: OtpPurpose.PROFILE_CHANGE }),
        );
        const created = (prisma.profileChangeRequest.create as jest.Mock).mock.calls[0][0] as any;
        expect(created.data.metadata.newValueVerified).toBe(true);
    });

    it('approval binds a verified new email, revokes sessions and alerts the OLD contacts', async () => {
        const { service, prisma, security } = build();
        await service.resolveRequest('r1', 'APPROVE', 'admin1');
        const update = (prisma.user.update as jest.Mock).mock.calls[0][0] as any;
        expect(update.data.email).toBe('new@store.com');
        expect(update.data.emailVerifiedAt).toBeInstanceOf(Date);
        expect(security.protectAfterContactChange).toHaveBeenCalledWith('m1');
        expect(security.notifyOldContacts).toHaveBeenCalledWith(
            expect.objectContaining({
                field: 'email',
                source: 'ADMIN',
                oldEmail: 'owner@store.com',
                oldPhone: '+966500000009',
            }),
        );
        const actions = (prisma.securityLog.create as jest.Mock).mock.calls.map((c: any) => c[0].data.action);
        expect(actions).toContain('PROFILE_CHANGE_APPROVED');
    });

    it('a legacy request (new value never OTP-verified) is approved but stays UNVERIFIED', async () => {
        const { service, prisma } = build({ metadata: null });
        await service.resolveRequest('r1', 'APPROVE', 'admin1');
        const update = (prisma.user.update as jest.Mock).mock.calls[0][0] as any;
        expect(update.data.emailVerifiedAt).toBeNull();
    });

    it('rejection is security-logged and changes nothing', async () => {
        const { service, prisma, security } = build();
        await service.resolveRequest('r1', 'REJECT', 'admin1', 'nope');
        expect(prisma.user.update).not.toHaveBeenCalled();
        expect(security.protectAfterContactChange).not.toHaveBeenCalled();
        const actions = (prisma.securityLog.create as jest.Mock).mock.calls.map((c: any) => c[0].data.action);
        expect(actions).toContain('PROFILE_CHANGE_REJECTED');
    });
});
