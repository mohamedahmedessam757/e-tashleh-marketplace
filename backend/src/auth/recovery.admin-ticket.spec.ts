import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { RecoveryService } from './recovery.service';

const FREEZE_NOTE = 'High-risk LOST_BOTH recovery — pending admin review';

function awaitingRequest(overrides: Record<string, unknown> = {}) {
    return {
        id: 'req-1',
        userId: 'user-1',
        caseType: 'LOST_BOTH',
        status: 'APPROVED_AWAITING_CONTACTS',
        oldPhone: '+966540006158',
        newPhone: null,
        oldEmail: 'vendor@example.com',
        newEmail: null,
        resumeTokenHash: 'old-hash',
        resumeTokenExpiresAt: new Date('2026-11-02T00:40:09.938Z'),
        user: {
            id: 'user-1',
            name: 'Vendor',
            role: 'VENDOR',
            email: 'vendor@example.com',
            phone: '+966540006158',
            recoveryStatus: 'APPROVED_AWAITING_CONTACTS',
            withdrawalsFrozen: true,
            withdrawalFreezeNote: FREEZE_NOTE,
            passwordHash: 'must-not-leak',
        },
        ...overrides,
    };
}

function build() {
    const prisma = {
        accountRecoveryRequest: {
            findMany: jest.fn(),
            findUnique: jest.fn(),
            updateMany: jest.fn(async () => ({ count: 1 })),
        },
        user: { update: jest.fn(async () => ({})) },
        securityLog: { create: jest.fn(async () => ({})) },
        $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    };
    const emailChannel = { sendRecoveryResumeToken: jest.fn(), sendRecoveryRejectionEmail: jest.fn() };
    const audit = { logAction: jest.fn(async () => ({})) };
    const platformSettings = { logAdminActivity: jest.fn(async () => ({})) };
    const service = new RecoveryService(
        prisma as any,
        {} as any,
        audit as any,
        platformSettings as any,
        {} as any,
        {} as any,
        emailChannel as any,
        {} as any,
    );
    return { service, prisma: prisma as any, emailChannel, audit, platformSettings };
}

describe('RecoveryService admin ticket — display, reissue, close', () => {
    beforeEach(() => jest.clearAllMocks());

    it('lists the ticket without the token hash or the password, and marks an expired token', async () => {
        const { service, prisma } = build();
        prisma.accountRecoveryRequest.findMany.mockResolvedValue([awaitingRequest()]);

        const [row] = await service.getPendingRequests();

        expect(row).not.toHaveProperty('resumeTokenHash');
        expect(JSON.stringify(row)).not.toContain('must-not-leak');
        expect(row.resumeTokenState).toBe('expired');
        expect(row.userPhone).toBe('+966540006158');
        expect(row.userEmail).toBe('vendor@example.com');
        expect(row.newPhone).toBeNull();
        expect(row.recoveryFreezeActive).toBe(true);
        expect(row.user).toEqual({
            id: 'user-1',
            name: 'Vendor',
            role: 'VENDOR',
            phone: '+966540006158',
            email: 'vendor@example.com',
        });
    });

    it('reissues a 24h token once, revokes the previous hash, and does not email it', async () => {
        const { service, prisma, emailChannel, audit } = build();
        prisma.accountRecoveryRequest.findUnique.mockResolvedValue(awaitingRequest());

        const res = await service.reissueResumeToken('req-1', 'admin-1', '1.1.1.1', 'ua');

        expect(res.resumeToken).toMatch(/^[a-f0-9]{64}$/);
        expect(res.emailSent).toBe(false);
        expect(new Date(res.resumeTokenExpiresAt).getTime()).toBeGreaterThan(Date.now() + 23 * 60 * 60 * 1000);
        const write = prisma.accountRecoveryRequest.updateMany.mock.calls[0][0];
        expect(write.where).toEqual({ id: 'req-1', status: 'APPROVED_AWAITING_CONTACTS' });
        expect(write.data.resumeTokenHash).toHaveLength(64);
        expect(write.data.resumeTokenHash).not.toBe(res.resumeToken);
        expect(write.data).not.toHaveProperty('status');
        expect(emailChannel.sendRecoveryResumeToken).not.toHaveBeenCalled();
        expect(prisma.securityLog.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    action: 'RECOVERY_RESUME_REISSUED',
                    userId: 'user-1',
                    isSuccess: true,
                }),
            }),
        );
        expect(audit.logAction).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'RECOVERY_RESUME_REISSUED',
                metadata: expect.objectContaining({ emailed: false }),
            }),
        );
        expect(JSON.stringify(audit.logAction.mock.calls)).not.toContain(res.resumeToken);
    });

    it('refuses to reissue a ticket that is not awaiting contacts', async () => {
        const { service, prisma, emailChannel } = build();
        prisma.accountRecoveryRequest.findUnique.mockResolvedValue(
            awaitingRequest({ status: 'APPROVED' }),
        );

        await expect(service.reissueResumeToken('req-1', 'admin-1')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'RECOVERY_REISSUE_NOT_ALLOWED' }),
        });
        expect(prisma.accountRecoveryRequest.updateMany).not.toHaveBeenCalled();
        expect(emailChannel.sendRecoveryResumeToken).not.toHaveBeenCalled();
    });

    it('closes an abandoned ticket, lifts the recovery freeze, and does not change contacts or send email', async () => {
        const { service, prisma, emailChannel, audit } = build();
        prisma.accountRecoveryRequest.findUnique.mockResolvedValue(awaitingRequest());

        const res = await service.closeAbandonedRequest('req-1', 'المطالبة تُركت أكثر من شهر', 'admin-1');

        expect(res).toEqual({ success: true, status: 'CLOSED', freezeLifted: true, emailSent: false });
        expect(prisma.accountRecoveryRequest.updateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({
                    status: 'CLOSED',
                    resumeTokenHash: null,
                    rejectionReason: 'المطالبة تُركت أكثر من شهر',
                }),
            }),
        );
        const userWrite = prisma.user.update.mock.calls[0][0].data;
        expect(userWrite).toEqual({
            recoveryStatus: null,
            withdrawalsFrozen: false,
            withdrawalFreezeNote: null,
            withdrawalsFrozenUntil: null,
        });
        expect(userWrite).not.toHaveProperty('phone');
        expect(userWrite).not.toHaveProperty('email');
        expect(emailChannel.sendRecoveryRejectionEmail).not.toHaveBeenCalled();
        expect(prisma.securityLog.create).toHaveBeenCalledWith(
            expect.objectContaining({
                data: expect.objectContaining({ action: 'RECOVERY_CLOSED', isSuccess: true }),
            }),
        );
        expect(audit.logAction).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'RECOVERY_CLOSED',
                metadata: expect.objectContaining({ phoneChanged: false, emailChanged: false, emailed: false }),
            }),
        );
    });

    it('keeps a manual fraud freeze when the ticket is closed', async () => {
        const { service, prisma } = build();
        prisma.accountRecoveryRequest.findUnique.mockResolvedValue(
            awaitingRequest({
                user: {
                    ...awaitingRequest().user,
                    withdrawalFreezeNote: 'Manual freeze after recovery fraud review',
                },
            }),
        );

        const res = await service.closeAbandonedRequest('req-1', 'إغلاق بعد مراجعة', 'admin-1');

        expect(res.freezeLifted).toBe(false);
        expect(prisma.user.update).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { recoveryStatus: null },
            }),
        );
    });

    it('requires a close reason and refuses a ticket that is still pending review', async () => {
        const { service, prisma } = build();

        await expect(service.closeAbandonedRequest('req-1', 'قص', 'admin-1')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'RECOVERY_CLOSE_REASON_REQUIRED' }),
        });

        prisma.accountRecoveryRequest.findUnique.mockResolvedValue(
            awaitingRequest({ status: 'PENDING_REVIEW' }),
        );
        await expect(service.closeAbandonedRequest('req-1', 'سبب كافٍ للإغلاق', 'admin-1')).rejects.toMatchObject({
            response: expect.objectContaining({ code: 'RECOVERY_CLOSE_NOT_ALLOWED' }),
        });
        expect(prisma.user.update).not.toHaveBeenCalled();
    });
});
