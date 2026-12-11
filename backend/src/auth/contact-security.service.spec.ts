import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import {
    CONTACT_CHANGE_FREEZE_MS,
    ContactSecurityService,
    maskEmailValue,
    maskPhoneValue,
} from './contact-security.service';

function build(opts?: { frozenUntil?: Date | null }) {
    const prisma = {
        session: { deleteMany: jest.fn(async () => ({ count: 2 })) },
        user: {
            findUnique: jest.fn(async () => ({ withdrawalsFrozenUntil: opts?.frozenUntil ?? null })),
            update: jest.fn(async () => ({})),
        },
    };
    const email = { sendContactChangeNotice: jest.fn(async () => ({ sent: true })) };
    const whatsapp = { sendByFamily: jest.fn(async () => ({ sent: true })) };
    const notifications = { notifyUser: jest.fn(async () => ({ id: 'n1' })) };
    const service = new ContactSecurityService(
        prisma as any,
        email as any,
        whatsapp as any,
        notifications as any,
    );
    return { service, prisma, email, whatsapp, notifications };
}

describe('mask helpers', () => {
    it('never reveals the whole value', () => {
        expect(maskEmailValue('sara@example.com')).toBe('sa***@example.com');
        expect(maskPhoneValue('+966500001234')).toBe('+****1234');
        expect(maskPhoneValue('12')).toBe('****');
    });
});

describe('ContactSecurityService.protectAfterContactChange', () => {
    beforeEach(() => jest.clearAllMocks());

    it('revokes every session when no token is kept', async () => {
        const { service, prisma } = build();
        const res = await service.protectAfterContactChange('u1');
        expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
        expect(res.sessionsRevoked).toBe(2);
    });

    it('keeps only the caller\'s own session', async () => {
        const { service, prisma } = build();
        await service.protectAfterContactChange('u1', { keepSessionToken: 'tok' });
        expect(prisma.session.deleteMany).toHaveBeenCalledWith({
            where: { userId: 'u1', token: { not: 'tok' } },
        });
    });

    it('pauses withdrawals for 12h', async () => {
        const { service, prisma } = build();
        const before = Date.now();
        const res = await service.protectAfterContactChange('u1');
        expect(res.frozenUntil.getTime()).toBeGreaterThanOrEqual(before + CONTACT_CHANGE_FREEZE_MS - 1000);
        expect(prisma.user.update).toHaveBeenCalledWith({
            where: { id: 'u1' },
            data: { withdrawalsFrozenUntil: res.frozenUntil },
        });
    });

    it('never shortens a longer freeze that already exists', async () => {
        const longFreeze = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const { service } = build({ frozenUntil: longFreeze });
        const res = await service.protectAfterContactChange('u1');
        expect(res.frozenUntil).toEqual(longFreeze);
    });
});

describe('ContactSecurityService.notifyOldContacts', () => {
    beforeEach(() => jest.clearAllMocks());

    const base = {
        userId: 'u1',
        role: 'CUSTOMER',
        name: 'Sara',
        source: 'SELF' as const,
        oldEmail: 'old@example.com',
        oldPhone: '+966500000001',
        oldCountryCode: 'SA',
    };

    it('alerts the old email, the old phone (WhatsApp) and the in-app inbox with MASKED data only', async () => {
        const { service, email, whatsapp, notifications } = build();
        const res = await service.notifyOldContacts({
            ...base,
            field: 'phone',
            newValue: '+966599998888',
        });
        expect(res).toEqual({ email: true, whatsapp: true, inApp: true });
        expect(email.sendContactChangeNotice).toHaveBeenCalledWith(
            expect.objectContaining({ to: 'old@example.com', maskedNewValue: '+****8888' }),
        );
        const waCall = (whatsapp.sendByFamily as jest.Mock).mock.calls[0] as any[];
        expect(waCall[0]).toBe('txn_account_access_customer');
        expect(waCall[1].phone).toBe('+966500000001');
        expect(JSON.stringify(waCall[1].fields)).not.toContain('599998888');
        expect(notifications.notifyUser).toHaveBeenCalled();
    });

    it('uses the merchant template for vendors', async () => {
        const { service, whatsapp } = build();
        await service.notifyOldContacts({ ...base, role: 'VENDOR', field: 'email', newValue: 'new@example.com' });
        expect((whatsapp.sendByFamily as jest.Mock).mock.calls[0][0]).toBe('txn_account_access_merchant');
    });

    it('skips the in-app notification when asked and tolerates missing contacts', async () => {
        const { service, email, whatsapp, notifications } = build();
        const res = await service.notifyOldContacts({
            userId: 'u1',
            role: 'CUSTOMER',
            field: 'email',
            source: 'RECOVERY',
            newValue: 'new@example.com',
            inApp: false,
        });
        expect(res).toEqual({ email: false, whatsapp: false, inApp: false });
        expect(email.sendContactChangeNotice).not.toHaveBeenCalled();
        expect(whatsapp.sendByFamily).not.toHaveBeenCalled();
        expect(notifications.notifyUser).not.toHaveBeenCalled();
    });

    it('never throws when a channel fails', async () => {
        const { service, email, whatsapp } = build();
        (email.sendContactChangeNotice as jest.Mock).mockImplementation(async () => {
            throw new Error('smtp down');
        });
        (whatsapp.sendByFamily as jest.Mock).mockImplementation(async () => {
            throw new Error('wa down');
        });
        await expect(
            service.notifyOldContacts({ ...base, field: 'email', newValue: 'new@example.com' }),
        ).resolves.toMatchObject({ email: false, whatsapp: false, inApp: true });
    });
});
