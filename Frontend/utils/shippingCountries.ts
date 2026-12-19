import { PHONE_COUNTRY_OPTIONS, parseStoredPhone } from './phoneCountries';

export const DEFAULT_DESTINATION_COUNTRY = 'SA';

export interface ShippingCountryOption {
  code: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  flag: string;
}

const DIAL_TO_CODE: Record<string, string> = {
  '+966': 'SA',
  '+971': 'AE',
  '+973': 'BH',
  '+974': 'QA',
  '+965': 'KW',
  '+968': 'OM',
};

export const SHIPPING_COUNTRY_CATALOG: ShippingCountryOption[] = PHONE_COUNTRY_OPTIONS.map((c) => ({
  code: DIAL_TO_CODE[c.code] || 'SA',
  dialCode: c.code,
  nameAr: c.countryAr,
  nameEn: c.country,
  flag: c.flag,
}));

export function shippingCountryLabel(code: string | null | undefined, isAr: boolean): string {
  const normalized = (code || DEFAULT_DESTINATION_COUNTRY).toUpperCase();
  const found = SHIPPING_COUNTRY_CATALOG.find((c) => c.code === normalized);
  if (!found) return code || (isAr ? 'السعودية' : 'Saudi Arabia');
  return isAr ? found.nameAr : found.nameEn;
}

export function countryCodeFromDial(dial?: string | null): string {
  if (!dial) return DEFAULT_DESTINATION_COUNTRY;
  const normalized = dial.startsWith('+') ? dial : `+${dial}`;
  return DIAL_TO_CODE[normalized] || DEFAULT_DESTINATION_COUNTRY;
}

export function defaultDestinationFromPhone(phone?: string | null, countryCode?: string | null): string {
  if (countryCode) return countryCodeFromDial(countryCode);
  const parsed = parseStoredPhone(phone, countryCode);
  return countryCodeFromDial(parsed.countryCode);
}

export interface LogisticsCountryConfig {
  code: string;
  dialCode?: string;
  nameAr?: string;
  nameEn?: string;
  enabled?: boolean;
  globalMinWeightKg?: number;
  globalMaxWeightKg?: number;
  shipmentTypes?: any[];
}

export interface LogisticsRootConfig {
  globalMinWeightKg?: number;
  globalMaxWeightKg?: number;
  shipmentTypes?: any[];
  countries?: LogisticsCountryConfig[];
}

/** Read one country's rates. Legacy configs without countries behave as Saudi Arabia. */
export function logisticsForCountry(
  logistics: LogisticsRootConfig | null | undefined,
  countryCode?: string | null,
): LogisticsCountryConfig {
  const code = (countryCode || DEFAULT_DESTINATION_COUNTRY).toUpperCase();
  const countries = Array.isArray(logistics?.countries) ? logistics!.countries! : [];
  const match = countries.find((c) => String(c.code || '').toUpperCase() === code);
  if (match) {
    return {
      ...match,
      shipmentTypes: match.shipmentTypes || [],
    };
  }
  if (countries.length > 0 && code !== DEFAULT_DESTINATION_COUNTRY) {
    return {
      code,
      enabled: false,
      shipmentTypes: [],
    };
  }
  return {
    code: DEFAULT_DESTINATION_COUNTRY,
    enabled: true,
    globalMinWeightKg: logistics?.globalMinWeightKg,
    globalMaxWeightKg: logistics?.globalMaxWeightKg,
    shipmentTypes: logistics?.shipmentTypes || [],
  };
}

export function enabledShippingCountries(logistics: LogisticsRootConfig | null | undefined): LogisticsCountryConfig[] {
  const countries = Array.isArray(logistics?.countries) ? logistics!.countries! : [];
  if (countries.length === 0) {
    return [{
      code: DEFAULT_DESTINATION_COUNTRY,
      enabled: true,
      shipmentTypes: logistics?.shipmentTypes || [],
    }];
  }
  return countries.filter((c) => c.enabled !== false);
}

/** Keep Saudi rates mirrored at the top level so older screens still read the previous table. */
export function persistLogisticsCountries(logistics: LogisticsRootConfig | null | undefined): LogisticsRootConfig {
  const normalized = normalizeLogisticsCountries(logistics);
  const saudi = (normalized.countries || []).find((c) => String(c.code).toUpperCase() === DEFAULT_DESTINATION_COUNTRY);
  return {
    ...normalized,
    countries: normalized.countries || [],
    globalMinWeightKg: saudi?.globalMinWeightKg ?? normalized.globalMinWeightKg ?? 0,
    globalMaxWeightKg: saudi?.globalMaxWeightKg ?? normalized.globalMaxWeightKg ?? 10000,
    shipmentTypes: saudi?.shipmentTypes ?? normalized.shipmentTypes ?? [],
  };
}

/** Ensure admin form always edits the country list, with current prices kept under Saudi Arabia. */
export function normalizeLogisticsCountries(logistics: LogisticsRootConfig | null | undefined): LogisticsRootConfig {
  const base = logistics || {};
  const existing = Array.isArray(base.countries) ? base.countries : [];
  if (existing.length > 0) {
    const saudi = existing.find((c) => String(c.code).toUpperCase() === DEFAULT_DESTINATION_COUNTRY);
    return {
      ...base,
      countries: existing,
      globalMinWeightKg: saudi?.globalMinWeightKg ?? base.globalMinWeightKg,
      globalMaxWeightKg: saudi?.globalMaxWeightKg ?? base.globalMaxWeightKg,
      shipmentTypes: saudi?.shipmentTypes ?? base.shipmentTypes ?? [],
    };
  }
  const catalog = SHIPPING_COUNTRY_CATALOG[0];
  return {
    ...base,
    countries: [{
      code: catalog.code,
      dialCode: catalog.dialCode,
      nameAr: catalog.nameAr,
      nameEn: catalog.nameEn,
      enabled: true,
      globalMinWeightKg: base.globalMinWeightKg ?? 0,
      globalMaxWeightKg: base.globalMaxWeightKg ?? 10000,
      shipmentTypes: base.shipmentTypes || [],
    }],
  };
}
