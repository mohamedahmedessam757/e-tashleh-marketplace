import { MerchantKind } from '@prisma/client';

const STAFF_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'SUPPORT',
  'VERIFICATION_OFFICER',
  'ACCOUNTANT',
]);

export function isPlatformAgent(kind: unknown): boolean {
  return kind === MerchantKind.PLATFORM_AGENT || kind === 'PLATFORM_AGENT';
}

export function parseMerchantKind(value: unknown): MerchantKind | null {
  if (value === MerchantKind.STORE || value === 'STORE') return MerchantKind.STORE;
  if (value === MerchantKind.PLATFORM_AGENT || value === 'PLATFORM_AGENT') {
    return MerchantKind.PLATFORM_AGENT;
  }
  return null;
}

export function canSeeMerchantKind(role: unknown): boolean {
  return STAFF_ROLES.has(String(role || '').toUpperCase());
}

function isPlainObject(value: object): boolean {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Remove the internal merchant classification from customer, vendor, and public payloads. */
export function stripMerchantKind<T>(value: T): T {
  if (value == null || typeof value !== 'object') return value;
  if (value instanceof Date) return value;
  if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripMerchantKind(item)) as T;
  }

  // Keep Prisma Decimal, and any other non-plain object, serializable via toJSON.
  if (!isPlainObject(value)) {
    const serializable = value as { toJSON?: () => unknown };
    if (typeof serializable.toJSON === 'function') {
      return stripMerchantKind(serializable.toJSON()) as T;
    }
    return value;
  }

  const input = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(input)) {
    if (key === 'merchantKind' || key === 'merchant_kind') continue;
    output[key] = stripMerchantKind(nested);
  }
  return output as T;
}
