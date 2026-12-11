import { describe, it, expect, jest } from '@jest/globals';
import { ConflictException } from '@nestjs/common';
import { UsersService } from './users.service';

type Row = { id: string; email: string; phone: string | null };

/** In-memory stand-in for the two Prisma calls the identity checks rely on. */
function buildService(rows: Row[]) {
    const prisma = {
        user: {
            findUnique: jest.fn(async ({ where }: any) =>
                where.email !== undefined
                    ? rows.find((r) => r.email === where.email) ?? null
                    : rows.find((r) => r.id === where.id) ?? null,
            ),
            findFirst: jest.fn(async ({ where }: any) => {
                const allowed: string[] = where.phone.in;
                return rows.find((r) => r.phone && allowed.includes(r.phone)) ?? null;
            }),
        },
        $queryRaw: jest.fn(async (_strings: TemplateStringsArray, needle: string) =>
            rows.filter((r) => r.email.toLowerCase() === needle).slice(0, 1).map((r) => ({ id: r.id })),
        ),
        $transaction: jest.fn(),
    };
    const service = new UsersService(prisma as any, {} as any, {} as any, {} as any);
    return { service, prisma };
}

const existing: Row[] = [
    { id: 'u1', email: 'khurayef@yahoo.com', phone: '+966536669975' },
    { id: 'u2', email: 'Legacy.Mixed@Gmail.com', phone: '0500000002' },
];

const baseDto = {
    password: 'secret123',
    name: 'Test Merchant',
    countryCode: '+966',
} as any;

describe('UsersService registration identity', () => {
    it('finds an account regardless of email casing (new lower-case row)', async () => {
        const { service } = buildService(existing);
        for (const typed of ['khurayef@yahoo.com', 'Khurayef@Yahoo.com', '  KHURAYEF@YAHOO.COM ']) {
            expect((await service.findByEmail(typed))?.id).toBe('u1');
        }
    });

    it('finds legacy mixed-case rows through the lower() fallback', async () => {
        const { service } = buildService(existing);
        expect((await service.findByEmail('legacy.mixed@gmail.com'))?.id).toBe('u2');
    });

    it('rejects a second registration with a case-variant email', async () => {
        const { service, prisma } = buildService(existing);
        await expect(
            service.create({ ...baseDto, email: 'KHURAYEF@yahoo.com', phone: '+966511111111' }),
        ).rejects.toMatchObject({ response: { code: 'EMAIL_ALREADY_REGISTERED' } });
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([
        '+966536669975',
        '966536669975',
        '0536669975',
        '+9660536669975',
        '00966536669975',
        '+966 53 666 9975',
        '٩٦٦٥٣٦٦٦٩٩٧٥',
    ])('rejects a second registration with phone typed as %s', async (phone) => {
        const { service, prisma } = buildService(existing);
        const attempt = service.create({ ...baseDto, email: 'brand.new@example.com', phone });
        await expect(attempt).rejects.toBeInstanceOf(ConflictException);
        await expect(attempt).rejects.toMatchObject({ response: { code: 'PHONE_ALREADY_REGISTERED' } });
        expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('also blocks a legacy-stored local-format phone (0500000002)', async () => {
        const { service } = buildService(existing);
        await expect(
            service.create({ ...baseDto, email: 'another@example.com', phone: '+966500000002' }),
        ).rejects.toMatchObject({ response: { code: 'PHONE_ALREADY_REGISTERED' } });
    });
});
