/** Shipping destination catalog. Keep in sync with registration dial codes. */
export const DEFAULT_DESTINATION_COUNTRY = 'SA';

export const SHIPPING_COUNTRY_CATALOG = [
  { code: 'SA', dialCode: '+966', nameAr: 'السعودية', nameEn: 'Saudi Arabia' },
  { code: 'AE', dialCode: '+971', nameAr: 'الإمارات', nameEn: 'United Arab Emirates' },
  { code: 'BH', dialCode: '+973', nameAr: 'البحرين', nameEn: 'Bahrain' },
  { code: 'QA', dialCode: '+974', nameAr: 'قطر', nameEn: 'Qatar' },
  { code: 'KW', dialCode: '+965', nameAr: 'الكويت', nameEn: 'Kuwait' },
  { code: 'OM', dialCode: '+968', nameAr: 'عُمان', nameEn: 'Oman' },
] as const;

export type ShippingCountryCode = (typeof SHIPPING_COUNTRY_CATALOG)[number]['code'];

const CODE_SET = new Set<string>(SHIPPING_COUNTRY_CATALOG.map((c) => c.code));

const ALIASES: Record<string, ShippingCountryCode> = {
  SA: 'SA',
  AE: 'AE',
  BH: 'BH',
  QA: 'QA',
  KW: 'KW',
  OM: 'OM',
  'SAUDI ARABIA': 'SA',
  SAUDI: 'SA',
  KSA: 'SA',
  'السعودية': 'SA',
  'المملكة العربية السعودية': 'SA',
  UAE: 'AE',
  'UNITED ARAB EMIRATES': 'AE',
  'الإمارات': 'AE',
  'الامارات': 'AE',
  BAHRAIN: 'BH',
  'البحرين': 'BH',
  QATAR: 'QA',
  'قطر': 'QA',
  KUWAIT: 'KW',
  'الكويت': 'KW',
  OMAN: 'OM',
  'عمان': 'OM',
  'عُمان': 'OM',
};

export function catalogCountry(code: string) {
  return SHIPPING_COUNTRY_CATALOG.find((c) => c.code === code) ?? null;
}

export function countryCodeFromDial(dial?: string | null): ShippingCountryCode | null {
  if (!dial) return null;
  const normalized = dial.replace(/\s+/g, '').trim();
  const withPlus = normalized.startsWith('+') ? normalized : `+${normalized}`;
  return SHIPPING_COUNTRY_CATALOG.find((c) => c.dialCode === withPlus)?.code ?? null;
}

/** Accept ISO codes and common Arabic/English names. Unknown free text returns null. */
export function resolveShippingCountryCode(input?: string | null): ShippingCountryCode | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const upper = trimmed.toUpperCase();
  if (CODE_SET.has(upper)) return upper as ShippingCountryCode;
  const fromDial = countryCodeFromDial(trimmed);
  if (fromDial) return fromDial;
  return ALIASES[trimmed] ?? ALIASES[upper] ?? null;
}

export function isShippingCountryCode(value: string): value is ShippingCountryCode {
  return CODE_SET.has(value);
}
