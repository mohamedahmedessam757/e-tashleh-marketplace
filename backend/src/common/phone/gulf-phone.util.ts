/** GCC dial codes supported at registration (matches Frontend auth forms). */
export const GULF_DIAL_CODES = [
    '+966',
    '+971',
    '+973',
    '+974',
    '+965',
    '+968',
] as const;

export type GulfDialCode = (typeof GULF_DIAL_CODES)[number];

const GCC_DIGITS = GULF_DIAL_CODES.map((c) => c.slice(1));

/** Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits → ASCII, so "٩٦٦٥…" equals "9665…". */
export function toAsciiDigits(value: string): string {
    return value
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function stripTrunkZeros(local: string): string {
    return local.replace(/^0+/, '');
}

function stripDialCode(digits: string): string | null {
    for (const code of GCC_DIGITS) {
        if (digits.startsWith(code)) {
            return digits.slice(code.length);
        }
    }
    return null;
}

function normalizeCountryCode(countryCode?: string | null): GulfDialCode | null {
    if (!countryCode?.trim()) return null;
    const trimmed = countryCode.replace(/\s+/g, '').trim();
    const withPlus = trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
    return (GULF_DIAL_CODES as readonly string[]).includes(withPlus)
        ? (withPlus as GulfDialCode)
        : null;
}

/**
 * Normalize phone to E.164 for GCC countries.
 * @param input - Full E.164, digits with country, or local 9-digit mobile
 * @param countryCode - e.g. +971 when input is local only
 */
export function normalizeGulfPhone(
    input: string,
    countryCode?: string | null,
): string {
    const trimmed = toAsciiDigits(input).replace(/\s+/g, '').trim();
    if (!trimmed) return trimmed;

    if (trimmed.startsWith('+')) {
        const digits = trimmed.slice(1).replace(/\D/g, '');
        const local = stripDialCode(digits);
        if (local !== null) {
            const prefix = digits.slice(0, digits.length - local.length);
            // A national trunk "0" after the dial code (+9660536…) is never part of E.164.
            return `+${prefix}${stripTrunkZeros(local)}`;
        }
        return `+${digits}`;
    }

    let digits = trimmed.replace(/\D/g, '');
    // International call prefix: 00966… ≡ +966…
    if (digits.startsWith('00') && stripDialCode(digits.slice(2)) !== null) {
        digits = digits.slice(2);
    }
    const embeddedLocal = stripDialCode(digits);
    if (embeddedLocal !== null) {
        const prefix = digits.slice(0, digits.length - embeddedLocal.length);
        return `+${prefix}${stripTrunkZeros(embeddedLocal)}`;
    }

    const cc = normalizeCountryCode(countryCode);
    let local = digits;
    if (local.startsWith('0')) {
        local = local.slice(1);
    }

    if (cc && local.length === 9 && local.startsWith('5')) {
        return `${cc}${local}`;
    }

    if (local.startsWith('05') && local.length === 10) {
        const fallback = cc ?? '+966';
        return `${fallback}${local.slice(1)}`;
    }

    if (local.startsWith('5') && local.length === 9) {
        const fallback = cc ?? '+966';
        return `${fallback}${local}`;
    }

    return digits ? `+${digits}` : trimmed;
}

/**
 * Every spelling under which the same GCC mobile number may already be stored
 * (legacy rows were saved exactly as typed). Used for duplicate detection, so a
 * number can never be registered twice just by changing its formatting.
 */
export function gulfPhoneLookupVariants(
    input: string,
    countryCode?: string | null,
): string[] {
    const canonical = normalizeGulfPhone(input, countryCode);
    if (!canonical) return [];

    const variants = new Set<string>([canonical]);
    const match = /^\+(966|971|973|974|965|968)(\d{7,10})$/.exec(canonical);
    if (match) {
        const [, cc, national] = match;
        variants.add(`${cc}${national}`);
        variants.add(`+${cc}0${national}`);
        variants.add(`${cc}0${national}`);
        variants.add(`00${cc}${national}`);
        variants.add(`0${national}`);
        variants.add(national);
    } else {
        variants.add(canonical.replace(/^\+/, ''));
    }
    return [...variants];
}

/** Combine stored user phone + countryCode when phone may be local-only. */
export function resolveUserPhone(
    phone: string | null | undefined,
    countryCode?: string | null,
): string | null {
    if (!phone?.trim()) return null;
    return normalizeGulfPhone(phone, countryCode);
}
