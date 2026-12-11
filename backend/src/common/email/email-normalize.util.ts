/**
 * Canonical form of an email address for identity checks and storage.
 * Mailbox identity on this platform is case-insensitive: "Khurayef@Yahoo.com"
 * and "khurayef@yahoo.com" are the same account holder.
 */
export function normalizeEmail(email: string | null | undefined): string {
    return String(email ?? '').trim().toLowerCase();
}
