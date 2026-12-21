import type { EarnIncomeConfig } from '../types/earnIncome';
import { DEFAULT_CAR_REPAIR } from './carRepairContent';
import type { SystemConfig } from '../stores/useAdminStore';
import { persistLogisticsCountries } from './shippingCountries';
import { guestLanding } from '../data/locales/guest-landing';
import { common } from '../data/locales/common';
import {
  businessLicenseSections,
  BUSINESS_LICENSE_NUMBER,
  NOMO_REGISTRY_PDF_URL,
} from '../data/businessLicense';

function licenseField(labelEn: string): { valueAr: string; valueEn: string } | null {
  for (const section of businessLicenseSections) {
    const f = section.fields.find((x) => x.labelEn === labelEn);
    if (f) return f;
  }
  return null;
}

export function buildEarnIncomeFromLocale(): EarnIncomeConfig {
  const ar = common.ar.loyaltySystem;
  const en = common.en.loyaltySystem;

  return {
    enabled: true,
    heroIconUrl: '/logo.webp',
    heroTitleAr: ar.title,
    heroTitleEn: en.title,
    heroSubtitleAr: ar.subtitle,
    heroSubtitleEn: en.subtitle,
    navBadgeAr: 'نظام الأرباح الذكي 2026',
    navBadgeEn: 'SMART PROFIT ENGINE 2026',
    ctaAr: ar.cta,
    ctaEn: en.cta,
    intro: {
      titleAr: ar.intro.title,
      titleEn: en.intro.title,
      desc1Ar: ar.intro.desc1,
      desc1En: en.intro.desc1,
      desc2Ar: ar.intro.desc2,
      desc2En: en.intro.desc2,
      desc3Ar: ar.intro.desc3,
      desc3En: en.intro.desc3,
    },
    howToStart: {
      titleAr: ar.howToStart.title,
      titleEn: en.howToStart.title,
      steps: [
        { titleAr: ar.howToStart.step1.title, titleEn: en.howToStart.step1.title, descAr: ar.howToStart.step1.desc, descEn: en.howToStart.step1.desc },
        { titleAr: ar.howToStart.step2.title, titleEn: en.howToStart.step2.title, descAr: ar.howToStart.step2.desc, descEn: en.howToStart.step2.desc },
        { titleAr: ar.howToStart.step3.title, titleEn: en.howToStart.step3.title, descAr: ar.howToStart.step3.desc, descEn: en.howToStart.step3.desc },
        { titleAr: ar.howToStart.step4.title, titleEn: en.howToStart.step4.title, descAr: ar.howToStart.step4.desc, descEn: en.howToStart.step4.desc },
      ],
    },
    first: {
      titleAr: ar.first.title,
      titleEn: en.first.title,
      subtitleAr: ar.first.subtitle,
      subtitleEn: en.first.subtitle,
      bulletsAr: [ar.first.bullet1, ar.first.bullet2, ar.first.bullet3],
      bulletsEn: [en.first.bullet1, en.first.bullet2, en.first.bullet3],
    },
    second: {
      titleAr: ar.second.title,
      titleEn: en.second.title,
      subtitleAr: ar.second.subtitle,
      subtitleEn: en.second.subtitle,
      bulletsAr: [ar.second.bullet1, ar.second.bullet2, ar.second.bullet3],
      bulletsEn: [en.second.bullet1, en.second.bullet2, en.second.bullet3],
    },
    timing: {
      titleAr: ar.timing.title,
      titleEn: en.timing.title,
      subtitleAr: ar.timing.subtitle,
      subtitleEn: en.timing.subtitle,
      bulletsAr: [ar.timing.bullet1, ar.timing.bullet2, ar.timing.bullet3],
      bulletsEn: [en.timing.bullet1, en.timing.bullet2, en.timing.bullet3],
      footerAr: ar.timing.footer,
      footerEn: en.timing.footer,
    },
    whyDifferent: {
      titleAr: ar.whyDifferent.title,
      titleEn: en.whyDifferent.title,
      bulletsAr: [ar.whyDifferent.bullet1, ar.whyDifferent.bullet2, ar.whyDifferent.bullet3, ar.whyDifferent.bullet4],
      bulletsEn: [en.whyDifferent.bullet1, en.whyDifferent.bullet2, en.whyDifferent.bullet3, en.whyDifferent.bullet4],
    },
    imagine: {
      titleAr: ar.imagine.title,
      titleEn: en.imagine.title,
      p1Ar: ar.imagine.p1,
      p1En: en.imagine.p1,
      p2Ar: ar.imagine.p2,
      p2En: en.imagine.p2,
    },
    statsLabels: {
      activeUsersAr: ar.stats.activeUsers,
      activeUsersEn: en.stats.activeUsers,
      totalDistributedAr: ar.stats.totalDistributed,
      totalDistributedEn: en.stats.totalDistributed,
      referralsAr: ar.stats.referrals,
      referralsEn: en.stats.referrals,
    },
  };
}

export function getSystemConfigDefaults(): SystemConfig {
  const arAbout = guestLanding.ar.about;
  const enAbout = guestLanding.en.about;
  const ern = licenseField('ERN Number');
  const nameAr = licenseField('Business Name Arabic');
  const nameEn = licenseField('Business Name English');
  const expiry = licenseField('Expiry Date');

  return {
    general: {
      platformName: 'e-tashleh',
      contactEmail: 'shop@e-tashleh.shop',
      supportPhone: '0525700525',
      enablePreferencesStep: true,
      logoUrl: '/logo.png',
      logoDarkUrl: '/logo_nomo.png',
      contacts: {
        customer: 'cs@e-tashleh.shop',
        merchant: 'sl@e-tashleh.shop',
        wholesale: 'wh@e-tashleh.shop',
        company: 'shop@e-tashleh.shop',
      },
      earnIncome: buildEarnIncomeFromLocale(),
      carRepair: DEFAULT_CAR_REPAIR,
    },
    company: {
      legalNameAr: nameAr?.valueAr || 'إليب ش.م.ح. - ذ.م.م',
      legalNameEn: nameEn?.valueEn || 'Ellipp FZ_LLC',
      crNumber: '4036902',
      taxNumber: '',
      licenseNumber: BUSINESS_LICENSE_NUMBER,
      licenseExpiry: expiry?.valueEn?.includes('/') ? expiry.valueEn : '2027-06-19',
      hqAddressAr: `إمارة رأس الخيمة - ${guestLanding.ar.footer.companyInfo.address}`,
      hqAddressEn: `Ras Al Khaimah - ${guestLanding.en.footer.companyInfo.address}`,
      economicRegistryNumber: ern?.valueEn || '41200000000045000927',
      economicRegistryContentAr: businessLicenseSections
        .map((s) => `${s.titleAr}\n${s.fields.map((f) => `${f.labelAr}: ${f.valueAr}`).join('\n')}`)
        .join('\n\n'),
      economicRegistryContentEn: businessLicenseSections
        .map((s) => `${s.titleEn}\n${s.fields.map((f) => `${f.labelEn}: ${f.valueEn}`).join('\n')}`)
        .join('\n\n'),
      nomoDocumentUrl: NOMO_REGISTRY_PDF_URL,
      nomoDocumentUpdatedAt: undefined,
    },
    orderDurations: {
      assemblyCartDays: 7,
      returnWindowHours: 24,
      disputeWindowHours: 24,
      paymentTimeoutHours: 24,
      reminderDaysBeforeAssemblyExpiry: [5, 6],
      offerCollectionHours: 24,
      offerSelectionHours: 24,
      preparationHours: 48,
      delayedPreparationGraceHours: 24,
      shippingSlaHours: 72,
      correctionPeriodHours: 48,
      nonMatchingGraceMinutes: 2,
    },
    financial: {
      commissionRate: 25,
      minCommission: 100,
      gatewayFeePercent: 5.5,
      gatewayFeeFixedAed: 0,
      refundFeePercent: 1.5,
      disputeWithdrawalHoldEnabled: false,
      disputeWithdrawalHoldPercent: 25,
    },
    logistics: {
      globalMinWeightKg: 0,
      globalMaxWeightKg: 10000,
      shipmentTypes: [
        {
          id: 'standard',
          nameAr: 'شحن قياسي (قطع غيار عادية)',
          nameEn: 'Standard Shipping (Normal Parts)',
          basePrice: 0,
          isWeightBound: true,
          weightBrackets: [
            { id: 'w1', minWeight: 0, maxWeight: 5, price: 300 },
            { id: 'w2', minWeight: 5.001, maxWeight: 10, price: 400 },
            { id: 'w3', minWeight: 10.001, maxWeight: 20, price: 500 },
            { id: 'w4', minWeight: 20.001, maxWeight: 30, price: 600 },
            { id: 'w5', minWeight: 30.001, maxWeight: 40, price: 700 },
            { id: 'w6', minWeight: 40.001, maxWeight: 50, price: 800 },
            { id: 'w7', minWeight: 50.001, maxWeight: 60, price: 900 },
            { id: 'w8', minWeight: 60.001, maxWeight: 70, price: 1000 },
            { id: 'w9', minWeight: 70.001, maxWeight: 80, price: 1150 },
            { id: 'w10', minWeight: 80.001, maxWeight: 90, price: 1250 },
            { id: 'w11', minWeight: 90.001, maxWeight: 100, price: 1350 },
            { id: 'w12', minWeight: 100.001, maxWeight: 110, price: 1480 },
            { id: 'w13', minWeight: 110.001, maxWeight: 120, price: 1600 },
            { id: 'w14', minWeight: 120.001, maxWeight: 130, price: 1720 },
            { id: 'w15', minWeight: 130.001, maxWeight: 140, price: 1810 },
            { id: 'w16', minWeight: 140.001, maxWeight: 150, price: 1900 },
            { id: 'w17', minWeight: 150.001, maxWeight: 160, price: 2050 },
            { id: 'w18', minWeight: 160.001, maxWeight: 170, price: 2200 },
            { id: 'w19', minWeight: 170.001, maxWeight: 180, price: 2300 },
            { id: 'w20', minWeight: 180.001, maxWeight: 190, price: 2400 },
            { id: 'w21', minWeight: 190.001, maxWeight: 200, price: 2500 },
          ],
        },
        {
          id: 'engine',
          nameAr: 'شحن ماكينة (محرك)',
          nameEn: 'Engine Shipping',
          basePrice: 0,
          isWeightBound: false,
          hasCylinders: true,
          cylinderRates: [
            { cylinders: 4, price: 1700 },
            { cylinders: 6, price: 2200 },
            { cylinders: 8, price: 2800 },
            { cylinders: 10, price: 3300 },
          ],
          weightBrackets: [],
        },
        {
          id: 'gearbox',
          nameAr: 'شحن ناقل الحركة',
          nameEn: 'Transmission Shipping',
          basePrice: 1200,
          isWeightBound: false,
          hasCylinders: false,
          weightBrackets: [],
        },
      ],
    },
    content: {
      vendorContract: { contentAr: '', contentEn: '', firstPartyConfig: {} },
      privacyPolicy: '...',
      invoiceFooter: 'ELLIPP FZ LLC...',
    },
  } as SystemConfig;
}

function isEmpty(v: unknown): boolean {
  if (v === undefined || v === null || v === '') return true;
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'object') return Object.keys(v as object).length === 0;
  return false;
}

export function mergeSystemConfig(api: Partial<SystemConfig> | null | undefined): SystemConfig {
  const defaults = getSystemConfigDefaults();
  if (!api) return defaults;

  const merge = (base: Record<string, unknown>, over: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = { ...base };
    for (const key of new Set([...Object.keys(base), ...Object.keys(over)])) {
      const b = base[key];
      const o = over[key];
      if (o === undefined || o === null) {
        out[key] = b;
      } else if (typeof o === 'boolean' || typeof o === 'number') {
        // Preserve explicit false / 0 — do not treat as empty
        out[key] = o;
      } else if (typeof o === 'object' && !Array.isArray(o) && typeof b === 'object' && b !== null && !Array.isArray(b)) {
        out[key] = merge(b as Record<string, unknown>, o as Record<string, unknown>);
      } else if (!isEmpty(o)) {
        out[key] = o;
      } else {
        out[key] = b;
      }
    }
    return out;
  };

  const merged = merge(defaults as unknown as Record<string, unknown>, api as unknown as Record<string, unknown>) as unknown as SystemConfig;
  const apiCountries = api?.logistics && Array.isArray((api.logistics as { countries?: unknown }).countries)
    ? (api.logistics as { countries: unknown[] }).countries
    : [];
  merged.logistics = persistLogisticsCountries({
    ...merged.logistics,
    countries: apiCountries.length > 0 ? (apiCountries as SystemConfig['logistics']['countries']) : [],
  }) as SystemConfig['logistics'];
  return merged;
}
