import { User } from '@prisma/client';

const ALWAYS_STRIP = ['passwordHash', 'otpCode', 'otpExpiresAt'] as const;

const SENSITIVE_USER_FIELDS = [
  'stripeCustomerId',
  'stripeAccountId',
  'recoveryStatus',
] as const;

export type SafeUser = Omit<User, 'passwordHash' | 'otpCode' | 'otpExpiresAt'> & {
  storeId?: string | null;
  store?: unknown;
};

export function sanitizeUser<T extends Record<string, unknown>>(
  user: T,
  options?: { includeFinancial?: boolean },
): Omit<T, 'passwordHash' | 'otpCode' | 'otpExpiresAt'> {
  if (!user) return user;
  const rest: Record<string, unknown> = { ...user };
  for (const key of ALWAYS_STRIP) {
    delete rest[key];
  }
  if (!options?.includeFinancial) {
    for (const key of SENSITIVE_USER_FIELDS) {
      delete rest[key];
    }
  }
  return rest as Omit<T, 'passwordHash' | 'otpCode' | 'otpExpiresAt'>;
}

export function isAdminRole(role: string | undefined | null): boolean {
  const r = (role ?? '').toUpperCase();
  return r === 'ADMIN' || r === 'SUPER_ADMIN' || r === 'SUPPORT';
}
