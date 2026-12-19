import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_DESTINATION_COUNTRY,
  catalogCountry,
  resolveShippingCountryCode,
} from './shipping-countries';

export interface WeightBracket {
  id: string;
  minWeight: number;
  maxWeight: number;
  price: number;
}

export interface ShipmentTypeConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  basePrice: number;
  isWeightBound: boolean;
  weightBrackets: WeightBracket[];
  hasCylinders?: boolean;
  cylinderRates?: { cylinders: number; price: number }[];
}

export interface LogisticsConfig {
  globalMinWeightKg: number;
  globalMaxWeightKg: number;
  shipmentTypes: ShipmentTypeConfig[];
}

export interface LogisticsCountryConfig extends LogisticsConfig {
  code: string;
  dialCode: string;
  nameAr: string;
  nameEn: string;
  enabled: boolean;
}

export interface LogisticsRootConfig extends LogisticsConfig {
  countries: LogisticsCountryConfig[];
}

const DEFAULTS: LogisticsConfig = {
  globalMinWeightKg: 0,
  globalMaxWeightKg: 10000,
  shipmentTypes: [],
};

@Injectable()
export class LogisticsConfigService {
  private readonly logger = new Logger(LogisticsConfigService.name);
  private cache: { config: LogisticsRootConfig; expiresAt: number } | null = null;
  private readonly TTL_MS = 60_000;

  constructor(private readonly prisma: PrismaService) {}

  invalidateCache(): void {
    this.cache = null;
  }

  /** Saudi rates when country is omitted, so older callers keep the previous single table. */
  async getConfig(countryCode?: string | null): Promise<LogisticsConfig> {
    const root = await this.getRootConfig();
    if (!countryCode) {
      return this.pickCountry(root, DEFAULT_DESTINATION_COUNTRY);
    }
    const resolved = resolveShippingCountryCode(countryCode);
    if (!resolved) {
      throw new BadRequestException({
        message: 'Invalid destination country',
        messageAr: 'دولة التوصيل غير صالحة',
        messageEn: 'Invalid destination country',
      });
    }
    const match = root.countries.find((country) => country.code === resolved);
    if (!match) {
      throw new BadRequestException({
        message: 'Shipping rates for this destination country are not configured',
        messageAr: 'أسعار الشحن لدولة التوصيل غير مُعدّة',
        messageEn: 'Shipping rates for this destination country are not configured',
      });
    }
    return match;
  }

  async getRootConfig(options?: { fresh?: boolean }): Promise<LogisticsRootConfig> {
    if (!options?.fresh && this.cache && Date.now() < this.cache.expiresAt) {
      return this.cache.config;
    }

    try {
      const row = await this.prisma.platformSettings.findUnique({
        where: { settingKey: 'system_config' },
      });
      const logistics = (row?.settingValue as Record<string, unknown>)?.logistics ?? {};
      const config = this.mergeRoot(logistics as Record<string, unknown>);
      this.cache = { config, expiresAt: Date.now() + this.TTL_MS };
      return config;
    } catch (e) {
      this.logger.warn('LogisticsConfig fallback to defaults', e);
      return this.mergeRoot({});
    }
  }

  async assertCountryEnabledForNewOrder(countryCode: string): Promise<LogisticsCountryConfig> {
    const root = await this.getRootConfig();
    const country = root.countries.find((c) => c.code === countryCode);
    if (!country) {
      throw new BadRequestException({
        message: 'Destination country is not available for shipping',
        messageAr: 'دولة التوصيل غير متاحة للشحن',
        messageEn: 'Destination country is not available for shipping',
      });
    }
    if (!country.enabled) {
      throw new BadRequestException({
        message: 'Shipping to this country is currently disabled',
        messageAr: 'الشحن إلى هذه الدولة متوقف حالياً',
        messageEn: 'Shipping to this country is currently disabled',
      });
    }
    return country;
  }

  /**
   * Validates a SINGLE offer/package weight against the destination country min/max.
   *
   * NEVER pass the sum of multiple assembly-cart offers. Cart batch shipping has
   * no combined-weight limit by product policy (2026) — parts are priced/accepted
   * individually, then may ship together on one waybill regardless of total kg.
   */
  async assertWeightAllowed(
    weightKg: number,
    options?: { shipmentTypeId?: string; countryCode?: string | null },
    lang: 'ar' | 'en' = 'en',
  ): Promise<void> {
    const cfg = await this.getConfig(options?.countryCode);
    if (!this.isWeightEnforcementEnabled(cfg)) {
      return;
    }

    if (options?.shipmentTypeId) {
      const type = cfg.shipmentTypes.find((t) => t.id === options.shipmentTypeId);
      if (type && !type.isWeightBound) {
        return;
      }
    }

    const w = Number(weightKg);
    if (!Number.isFinite(w) || w < 0) {
      throw new BadRequestException(
        lang === 'ar' ? 'الوزن غير صالح' : 'Invalid weight',
      );
    }
    if (w > 0 && (w < cfg.globalMinWeightKg || w > cfg.globalMaxWeightKg)) {
      throw new BadRequestException(
        lang === 'ar'
          ? `الوزن يجب أن يكون بين ${cfg.globalMinWeightKg} و ${cfg.globalMaxWeightKg} كجم`
          : `Weight must be between ${cfg.globalMinWeightKg} and ${cfg.globalMaxWeightKg} kg`,
      );
    }
  }

  allowsUnlimitedCartBatchWeight(): boolean {
    return true;
  }

  isWeightEnforcementEnabled(config?: LogisticsConfig): boolean {
    const cfg = config ?? this.cache?.config;
    if (!cfg) return false;
    return cfg.shipmentTypes.some((t) => t.isWeightBound);
  }

  getPublicSnapshot(config: LogisticsConfig | LogisticsRootConfig) {
    const root = 'countries' in config && Array.isArray(config.countries)
      ? config
      : this.mergeRoot(config as unknown as Record<string, unknown>);
    const saudi = this.pickCountry(root, DEFAULT_DESTINATION_COUNTRY);
    return {
      globalMinWeightKg: saudi.globalMinWeightKg,
      globalMaxWeightKg: saudi.globalMaxWeightKg,
      shipmentTypes: this.publicTypes(saudi.shipmentTypes),
      countries: root.countries.map((country) => ({
        code: country.code,
        dialCode: country.dialCode,
        nameAr: country.nameAr,
        nameEn: country.nameEn,
        enabled: country.enabled,
        globalMinWeightKg: country.globalMinWeightKg,
        globalMaxWeightKg: country.globalMaxWeightKg,
        shipmentTypes: this.publicTypes(country.shipmentTypes),
      })),
    };
  }

  computeShippingCost(params: {
    partType?: string | null;
    weightKg?: number | null;
    cylinders?: number | null;
    config?: LogisticsConfig;
  }): number {
    const cfg = params.config;
    if (!cfg) return 0;
    const typeId = params.partType || 'standard';
    const shipmentType = cfg.shipmentTypes.find((t) => t.id === typeId);
    if (!shipmentType) return 0;

    if (shipmentType.hasCylinders) {
      const rate = (shipmentType.cylinderRates || []).find(
        (r) => r.cylinders === Number(params.cylinders),
      );
      return rate ? Number(rate.price) || 0 : 0;
    }

    if (shipmentType.isWeightBound) {
      const w = Number(params.weightKg) || 0;
      if (!(w > 0)) return 0;
      const brackets = shipmentType.weightBrackets || [];
      const bracket = brackets.find((b) => w >= b.minWeight && w <= b.maxWeight);
      if (bracket) return Number(bracket.price) || 0;
      if (brackets.length > 0) {
        const sorted = [...brackets].sort((a, b) => b.maxWeight - a.maxWeight);
        if (w > sorted[0].maxWeight) return Number(sorted[0].price) || 0;
      }
      return 0;
    }

    return Number(shipmentType.basePrice) || 0;
  }

  assertEngineCylindersPriced(params: {
    partType?: string | null;
    cylinders?: number | null;
    config?: LogisticsConfig;
  }): void {
    const cfg = params.config;
    if (!cfg) return;
    const typeId = params.partType || 'standard';
    const shipmentType = cfg.shipmentTypes.find((t) => t.id === typeId);
    if (!shipmentType?.hasCylinders) return;
    const cylinders = Number(params.cylinders);
    const rate = (shipmentType.cylinderRates || []).find((r) => r.cylinders === cylinders);
    if (!rate || !(Number(rate.price) > 0)) {
      throw new BadRequestException(
        'عدد السلندرات غير مدعوم في تسعير شحن المحرك',
      );
    }
  }

  /**
   * Reject unsafe logistics edits before they are stored.
   * Saudi Arabia stays, unknown codes are rejected, and a country used by orders cannot be removed.
   */
  async assertLogisticsUpdateAllowed(nextLogistics: unknown, previousLogistics: unknown): Promise<void> {
    const nextRaw = (nextLogistics ?? {}) as Record<string, unknown>;
    const rawCountries = Array.isArray(nextRaw.countries) ? nextRaw.countries : [];
    for (const raw of rawCountries) {
      if (!raw || typeof raw !== 'object') {
        throw new BadRequestException('Invalid shipping country entry');
      }
      const code = resolveShippingCountryCode(String((raw as Record<string, unknown>).code ?? ''));
      if (!code) {
        throw new BadRequestException({
          message: 'Unknown shipping country code',
          messageAr: 'كود دولة الشحن غير معروف',
          messageEn: 'Unknown shipping country code',
        });
      }
    }
    if (
      rawCountries.length > 0 &&
      !rawCountries.some((raw) =>
        resolveShippingCountryCode(String((raw as Record<string, unknown>).code ?? '')) === DEFAULT_DESTINATION_COUNTRY,
      )
    ) {
      throw new BadRequestException('Saudi Arabia logistics cannot be removed');
    }
    const rawSaudi = rawCountries.find((raw) =>
      resolveShippingCountryCode(String((raw as Record<string, unknown>).code ?? '')) === DEFAULT_DESTINATION_COUNTRY,
    ) as Record<string, unknown> | undefined;
    if (rawSaudi && rawSaudi.enabled === false) {
      throw new BadRequestException({
        message: 'Saudi Arabia shipping cannot be disabled',
        messageAr: 'لا يمكن إيقاف الشحن إلى السعودية',
        messageEn: 'Saudi Arabia shipping cannot be disabled',
      });
    }
    const next = this.mergeRoot(nextRaw);
    const prev = this.mergeRoot((previousLogistics ?? {}) as Record<string, unknown>);
    const saudi = next.countries.find((c) => c.code === DEFAULT_DESTINATION_COUNTRY);
    if (!saudi) {
      throw new BadRequestException('Saudi Arabia logistics cannot be removed');
    }
    if (!saudi.enabled) {
      throw new BadRequestException({
        message: 'Saudi Arabia shipping cannot be disabled',
        messageAr: 'لا يمكن إيقاف الشحن إلى السعودية',
        messageEn: 'Saudi Arabia shipping cannot be disabled',
      });
    }
    const nextCodes = new Set(next.countries.map((c) => c.code));
    const removed = prev.countries.filter((c) => !nextCodes.has(c.code)).map((c) => c.code);
    if (removed.length === 0) return;
    const used = await this.prisma.order.count({
      where: { destinationCountry: { in: removed } },
    });
    if (used > 0) {
      throw new BadRequestException({
        message: 'Cannot delete a shipping country that already has orders. Disable it instead.',
        messageAr: 'لا يمكن حذف دولة لها طلبات. أوقف الشحن إليها بدلاً من الحذف.',
        messageEn: 'Cannot delete a shipping country that already has orders. Disable it instead.',
      });
    }
  }

  /** Keep previously saved countries if a legacy client posts logistics without a countries list. */
  preserveCountriesIfMissing(nextLogistics: unknown, previousLogistics: unknown): unknown {
    const next = (nextLogistics && typeof nextLogistics === 'object')
      ? { ...(nextLogistics as Record<string, unknown>) }
      : {};
    const nextCountries = Array.isArray(next.countries) ? next.countries : [];
    const prev = (previousLogistics && typeof previousLogistics === 'object')
      ? (previousLogistics as Record<string, unknown>)
      : {};
    const prevCountries = Array.isArray(prev.countries) ? prev.countries : [];
    if (nextCountries.length === 0 && prevCountries.length > 0) {
      next.countries = prevCountries;
    }
    return next;
  }

  private pickCountry(root: LogisticsRootConfig, countryCode?: string | null): LogisticsCountryConfig {
    const resolved = resolveShippingCountryCode(countryCode) || DEFAULT_DESTINATION_COUNTRY;
    const match = root.countries.find((c) => c.code === resolved);
    if (match) return match;
    const saudi = root.countries.find((c) => c.code === DEFAULT_DESTINATION_COUNTRY);
    if (saudi) return saudi;
    return {
      code: DEFAULT_DESTINATION_COUNTRY,
      dialCode: '+966',
      nameAr: 'السعودية',
      nameEn: 'Saudi Arabia',
      enabled: true,
      ...DEFAULTS,
    };
  }

  private publicTypes(types: ShipmentTypeConfig[]) {
    return types.map((t) => ({
      id: t.id,
      nameAr: t.nameAr,
      nameEn: t.nameEn,
      basePrice: t.basePrice,
      isWeightBound: t.isWeightBound,
      weightBrackets: t.weightBrackets,
      hasCylinders: Boolean(t.hasCylinders),
      cylinderRates: t.cylinderRates || [],
    }));
  }

  private mergeRoot(fromDb: Record<string, unknown>): LogisticsRootConfig {
    const legacy = this.mergeCountryRates(fromDb);
    const rawCountries = Array.isArray(fromDb.countries) ? fromDb.countries : [];
    const countries: LogisticsCountryConfig[] = [];
    const seen = new Set<string>();

    for (const raw of rawCountries) {
      if (!raw || typeof raw !== 'object') continue;
      const row = raw as Record<string, unknown>;
      const code = resolveShippingCountryCode(String(row.code ?? ''));
      if (!code || seen.has(code)) continue;
      const catalog = catalogCountry(code)!;
      const rates = this.mergeCountryRates(row);
      seen.add(code);
      countries.push({
        code,
        dialCode: catalog.dialCode,
        nameAr: typeof row.nameAr === 'string' && row.nameAr.trim() ? row.nameAr.trim() : catalog.nameAr,
        nameEn: typeof row.nameEn === 'string' && row.nameEn.trim() ? row.nameEn.trim() : catalog.nameEn,
        enabled: code === DEFAULT_DESTINATION_COUNTRY ? true : row.enabled !== false,
        ...rates,
      });
    }

    if (!seen.has(DEFAULT_DESTINATION_COUNTRY)) {
      const catalog = catalogCountry(DEFAULT_DESTINATION_COUNTRY)!;
      countries.unshift({
        code: catalog.code,
        dialCode: catalog.dialCode,
        nameAr: catalog.nameAr,
        nameEn: catalog.nameEn,
        enabled: true,
        ...legacy,
      });
    }

    const saudi = countries.find((c) => c.code === DEFAULT_DESTINATION_COUNTRY)!;
    return {
      globalMinWeightKg: saudi.globalMinWeightKg,
      globalMaxWeightKg: saudi.globalMaxWeightKg,
      shipmentTypes: saudi.shipmentTypes,
      countries,
    };
  }

  private mergeCountryRates(fromDb: Record<string, unknown>): LogisticsConfig {
    const min = this.clampNum(fromDb.globalMinWeightKg, 0, 10_000, DEFAULTS.globalMinWeightKg);
    let max = this.clampNum(fromDb.globalMaxWeightKg, min, 10_000, DEFAULTS.globalMaxWeightKg);
    if (max < min) max = min;

    const shipmentTypes = Array.isArray(fromDb.shipmentTypes)
      ? (fromDb.shipmentTypes as ShipmentTypeConfig[])
      : DEFAULTS.shipmentTypes;

    return {
      globalMinWeightKg: min,
      globalMaxWeightKg: max,
      shipmentTypes,
    };
  }

  private clampNum(value: unknown, min: number, max: number, fallback: number): number {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }
}
