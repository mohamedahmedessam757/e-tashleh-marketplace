import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface PlatformContacts {
  customer: string;
  merchant: string;
  wholesale: string;
  company: string;
}

export interface EarnIncomeStep {
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export interface EarnIncomeConfig {
  enabled: boolean;
  heroIconUrl?: string;
  heroTitleAr: string;
  heroTitleEn: string;
  heroSubtitleAr: string;
  heroSubtitleEn: string;
  navBadgeAr: string;
  navBadgeEn: string;
  ctaAr: string;
  ctaEn: string;
  intro: {
    titleAr: string;
    titleEn: string;
    desc1Ar: string;
    desc1En: string;
    desc2Ar: string;
    desc2En: string;
    desc3Ar: string;
    desc3En: string;
  };
  howToStart: {
    titleAr: string;
    titleEn: string;
    steps: EarnIncomeStep[];
  };
  first: {
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    bulletsAr: string[];
    bulletsEn: string[];
  };
  second: {
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    bulletsAr: string[];
    bulletsEn: string[];
  };
  timing: {
    titleAr: string;
    titleEn: string;
    subtitleAr: string;
    subtitleEn: string;
    bulletsAr: string[];
    bulletsEn: string[];
    footerAr: string;
    footerEn: string;
  };
  whyDifferent: {
    titleAr: string;
    titleEn: string;
    bulletsAr: string[];
    bulletsEn: string[];
  };
  imagine: {
    titleAr: string;
    titleEn: string;
    p1Ar: string;
    p1En: string;
    p2Ar: string;
    p2En: string;
  };
  statsLabels: {
    activeUsersAr: string;
    activeUsersEn: string;
    totalDistributedAr: string;
    totalDistributedEn: string;
    referralsAr: string;
    referralsEn: string;
  };
}

export interface CarRepairConfig {
  enabled: boolean;
  buttonLine1Ar: string;
  buttonLine1En: string;
  buttonLine2Ar: string;
  buttonLine2En: string;
  buttonLine3Ar: string;
  buttonLine3En: string;
  imageAltAr: string;
  imageAltEn: string;
  heroTitleAr: string;
  heroTitleEn: string;
  heroLeadAr: string;
  heroLeadEn: string;
  question1Ar: string;
  question1En: string;
  question2Ar: string;
  question2En: string;
  introAr: string;
  introEn: string;
  offersTitleAr: string;
  offersTitleEn: string;
  offersAr: string[];
  offersEn: string[];
  whyTitleAr: string;
  whyTitleEn: string;
  whyLeadAr: string;
  whyLeadEn: string;
  whyBodyAr: string;
  whyBodyEn: string;
  conditionsTitleAr: string;
  conditionsTitleEn: string;
  conditionsAr: string[];
  conditionsEn: string[];
  startTitleAr: string;
  startTitleEn: string;
  startAr: string[];
  startEn: string[];
  whatsappLabelAr: string;
  whatsappLabelEn: string;
  whatsappNumber: string;
  unavailableAr: string;
  unavailableEn: string;
}

export interface PlatformBrandingConfig {
  platformName: string;
  logoUrl?: string;
  logoDarkUrl?: string;
  faviconUrl?: string;
  contactEmail: string;
  supportPhone: string;
  contacts: PlatformContacts;
  earnIncome: EarnIncomeConfig;
  carRepair: CarRepairConfig;
}

const DEFAULT_CONTACTS: PlatformContacts = {
  customer: 'cs@e-tashleh.shop',
  merchant: 'sl@e-tashleh.shop',
  wholesale: 'wh@e-tashleh.shop',
  company: 'shop@e-tashleh.shop',
};

const DEFAULT_EARN_INCOME: EarnIncomeConfig = {
  enabled: true,
  heroTitleAr: 'اكسب دخل معنا',
  heroTitleEn: 'Earn Income With Us',
  heroSubtitleAr: 'انضم لبرنامج الولاء واكسب مع كل عملية',
  heroSubtitleEn: 'Join our loyalty program and earn on every transaction',
  navBadgeAr: 'نظام الأرباح الذكي 2026',
  navBadgeEn: 'SMART PROFIT ENGINE 2026',
  ctaAr: 'ابدأ الربح الآن',
  ctaEn: 'Start Earning Now',
  intro: {
    titleAr: '💡 مو مجرد شراء… هذا مصدر دخل لك',
    titleEn: '💡 Not just shopping… this is income for you',
    desc1Ar: 'كل طلب تقوم به داخل المنصة',
    desc1En: 'Every order you place on the platform',
    desc2Ar: '= أرباح تُضاف مباشرة إلى محفظتك',
    desc2En: '= Profits added directly to your wallet',
    desc3Ar: 'ابدأ اليوم… وخَلّ مشترياتك تشتغل لصالحك',
    desc3En: 'Start today… let your purchases work for you',
  },
  howToStart: {
    titleAr: '🚀 كيف تبدأ؟',
    titleEn: '🚀 How to start?',
    steps: [],
  },
  first: {
    titleAr: '💼 أولاً: نظام الولاء',
    titleEn: '💼 First: Loyalty system',
    subtitleAr: '',
    subtitleEn: '',
    bulletsAr: [],
    bulletsEn: [],
  },
  second: {
    titleAr: '🔗 ثانياً: نظام الإحالة',
    titleEn: '🔗 Second: Referral system',
    subtitleAr: '',
    subtitleEn: '',
    bulletsAr: [],
    bulletsEn: [],
  },
  timing: {
    titleAr: '⏱ متى تُحتسب الأرباح؟',
    titleEn: '⏱ When are profits counted?',
    subtitleAr: '',
    subtitleEn: '',
    bulletsAr: [],
    bulletsEn: [],
    footerAr: '',
    footerEn: '',
  },
  whyDifferent: {
    titleAr: '⭐ لماذا هذا النظام مختلف؟',
    titleEn: '⭐ Why is this system different?',
    bulletsAr: [],
    bulletsEn: [],
  },
  imagine: {
    titleAr: '🤯 تخيّل',
    titleEn: '🤯 Imagine',
    p1Ar: '',
    p1En: '',
    p2Ar: '',
    p2En: '',
  },
  statsLabels: {
    activeUsersAr: 'مستخدم نشط',
    activeUsersEn: 'Active users',
    totalDistributedAr: 'إجمالي المكافآت',
    totalDistributedEn: 'Total distributed',
    referralsAr: 'إحالات ناجحة',
    referralsEn: 'Successful referrals',
  },
};

const DEFAULT_CAR_REPAIR: CarRepairConfig = {
  enabled: true,
  buttonLine1Ar: 'أرسل سيارتك',
  buttonLine1En: 'Send your car',
  buttonLine2Ar: 'للإصلاح والتجديد',
  buttonLine2En: 'For repair and renewal',
  buttonLine3Ar: 'في الإمارات',
  buttonLine3En: 'In the UAE',
  imageAltAr: 'سيارة قيد الإصلاح والتجديد',
  imageAltEn: 'Car being repaired and renewed',
  heroTitleAr: 'ارسل لنا سيارتك للإصلاح والتجديد  في الإمارات',
  heroTitleEn: 'Send us your car for repair and renewal in the UAE',
  heroLeadAr: 'سيارتك تستحق الأفضل، ونحن نتولى المهمة من السعودية إلى الإمارات وحتى عودتها إليك.',
  heroLeadEn: 'Your car deserves the best, and we take on the task from Saudi Arabia to the UAE and until it returns to you.',
  question1Ar: 'هل لديك سيارة تعرضت لحادث كبير؟',
  question1En: 'Do you have a car that was involved in a major accident?',
  question2Ar: 'هل ترغب في تجديد سيارتك وتحويل شكلها إلى موديل أحدث؟',
  question2En: 'Would you like to renew your car and change its look to a newer model?',
  introAr: 'نقدم لك خدمة متكاملة تشمل نقل سيارتك من السعودية إلى الإمارات، وتوفير قطع الغيار، وتنفيذ الإصلاح أو التحديث، ثم إعادتها إليك بعد الانتهاء.',
  introEn: 'We offer you a complete service that includes transporting your car from Saudi Arabia to the UAE, providing spare parts, carrying out the repair or upgrade, then returning it to you after completion.',
  offersTitleAr: 'ماذا نقدم لك؟',
  offersTitleEn: 'What do we offer you?',
  offersAr: [
    'إصلاح السيارات المتضررة من الحوادث.',
    'تجديد الشكل الخارجي للسيارة إلى موديلات أحدث.',
    'توفير قطع الغيار المناسبة.',
    'تنفيذ أعمال الإصلاح والتركيب والتعديل.',
    'توثيق مراحل العمل بالصور والفيديو.',
    'توثيق القطع التي تم استبدالها.',
    'إعادة القطع القديمة مع السيارة في شنطة السيارة وفق الاتفاق.',
    'متابعة عملية النقل من السعودية إلى الإمارات والعودة.',
  ],
  offersEn: [
    'Repairing cars damaged in accidents.',
    'Renewing the exterior appearance of the car to newer models.',
    'Providing the suitable spare parts.',
    'Carrying out repair, installation, and modification work.',
    'Documenting the work stages with photos and video.',
    'Documenting the parts that were replaced.',
    'Returning the old parts with the car in the car trunk according to the agreement.',
    'Following up the transport process from Saudi Arabia to the UAE and back.',
  ],
  whyTitleAr: 'لماذا تختار خدمتنا؟',
  whyTitleEn: 'Why choose our service?',
  whyLeadAr: 'وفّر على نفسك عناء شراء وشحن قطع الغيار!',
  whyLeadEn: 'Save yourself the hassle of buying and shipping spare parts!',
  whyBodyAr: 'بدلاً من شراء القطع من الإمارات وإرسالها إلى السعودية وتحمل تكاليف الشحن والرسوم الجمركية وضريبة الاستيراد وإجراءات التخليص، أرسل سيارتك إلينا في الإمارات، ونحن نتولى توفير قطع الغيار الأصلية المناسبة، وتنفيذ أعمال الإصلاح والتجديد، وإدارة إجراءات النقل والتوثيق، حتى نعيد سيارتك إليك بعد اكتمال العمل',
  whyBodyEn: 'Instead of buying the parts from the UAE and sending them to Saudi Arabia and bearing shipping costs, customs duties, import tax, and clearance procedures, send your car to us in the UAE, and we take care of providing the suitable original spare parts, carrying out the repair and renewal work, and managing the transport and documentation procedures, until we return your car to you after the work is complete',
  conditionsTitleAr: 'شروط استقبال الطلب',
  conditionsTitleEn: 'Conditions for accepting the request',
  conditionsAr: [
    'أن تكون استمارة السيارة سارية المفعول.',
    'عدم وجود مخالفات مرورية تعيق إجراءات التفويض أو السفر.',
    'إمكانية إصدار التفويض اللازم لنقل السيارة.',
    'قبول الطلب بعد مراجعة بيانات السيارة وحالتها.',
  ],
  conditionsEn: [
    'The vehicle registration must be valid.',
    'There must be no traffic violations that hinder authorization or travel procedures.',
    'It must be possible to issue the authorization needed to transport the car.',
    'The request is accepted after reviewing the car data and condition.',
  ],
  startTitleAr: 'كيف تبدأ معنا؟',
  startTitleEn: 'How do you start with us?',
  startAr: [
    'أرسل بيانات سيارتك وصورها.',
    'وضح نوع الإصلاح أو التعديل المطلوب.',
    'أرسل بيانات التواصل وحالة الاستمارة والمخالفات.',
    'سيتواصل معك فريقنا لمناقشة الطلب والخطوات والتكاليف.',
  ],
  startEn: [
    'Send your car details and photos.',
    'Specify the type of repair or modification required.',
    'Send contact details and the status of the registration and violations.',
    'Our team will contact you to discuss the request, the steps, and the costs.',
  ],
  whatsappLabelAr: 'للتواصل عبر واتساب',
  whatsappLabelEn: 'To contact via WhatsApp',
  whatsappNumber: '+971525700525',
  unavailableAr: 'صفحة إرسال السيارة للإصلاح والتجديد غير متاحة حالياً',
  unavailableEn: 'The car repair and renewal page is currently unavailable',
};

const DEFAULTS: PlatformBrandingConfig = {
  platformName: 'e-tashleh',
  contactEmail: 'shop@e-tashleh.shop',
  supportPhone: '0525700525',
  contacts: DEFAULT_CONTACTS,
  earnIncome: DEFAULT_EARN_INCOME,
  carRepair: DEFAULT_CAR_REPAIR,
};

@Injectable()
export class PlatformBrandingService {
  private readonly logger = new Logger(PlatformBrandingService.name);
  private cache: { config: PlatformBrandingConfig; expiresAt: number } | null = null;
  private readonly TTL_MS = 60_000;

  constructor(private readonly prisma: PrismaService) {}

  invalidateCache(): void {
    this.cache = null;
  }

  async getConfig(): Promise<PlatformBrandingConfig> {
    if (this.cache && Date.now() < this.cache.expiresAt) {
      return this.cache.config;
    }

    try {
      const row = await this.prisma.platformSettings.findUnique({
        where: { settingKey: 'system_config' },
      });
      const general = (row?.settingValue as Record<string, unknown>)?.general ?? {};
      const config = this.merge(general as Record<string, unknown>);
      this.cache = { config, expiresAt: Date.now() + this.TTL_MS };
      return config;
    } catch (e) {
      this.logger.warn('PlatformBranding fallback to defaults', e);
      return { ...DEFAULTS };
    }
  }

  getPublicSnapshot(config: PlatformBrandingConfig) {
    return {
      platformName: config.platformName,
      logoUrl: config.logoUrl ?? null,
      logoDarkUrl: config.logoDarkUrl ?? null,
      faviconUrl: config.faviconUrl ?? null,
      contactEmail: config.contactEmail,
      supportPhone: config.supportPhone,
      contacts: config.contacts,
      earnIncome: config.earnIncome,
      carRepair: config.carRepair,
    };
  }

  sanitizeCarRepair(raw: unknown): CarRepairConfig {
    const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    return this.mergeCarRepair(src);
  }

  private str(v: unknown, fallback: string): string {
    return v !== undefined && v !== null && String(v).trim() ? String(v) : fallback;
  }

  private strArr(v: unknown, fallback: string[]): string[] {
    return Array.isArray(v) ? v.map((x) => String(x)) : fallback;
  }

  private mergeEarnIncome(raw: Record<string, unknown>): EarnIncomeConfig {
    const intro = (raw.intro ?? {}) as Record<string, unknown>;
    const how = (raw.howToStart ?? {}) as Record<string, unknown>;
    const first = (raw.first ?? {}) as Record<string, unknown>;
    const second = (raw.second ?? {}) as Record<string, unknown>;
    const timing = (raw.timing ?? {}) as Record<string, unknown>;
    const why = (raw.whyDifferent ?? {}) as Record<string, unknown>;
    const imagine = (raw.imagine ?? {}) as Record<string, unknown>;
    const stats = (raw.statsLabels ?? {}) as Record<string, unknown>;

    const steps = Array.isArray(how.steps)
      ? (how.steps as Record<string, unknown>[]).map((s) => ({
          titleAr: this.str(s.titleAr, ''),
          titleEn: this.str(s.titleEn, ''),
          descAr: this.str(s.descAr, ''),
          descEn: this.str(s.descEn, ''),
        }))
      : DEFAULT_EARN_INCOME.howToStart.steps;

    return {
      enabled: raw.enabled !== false,
      heroIconUrl: raw.heroIconUrl ? String(raw.heroIconUrl) : undefined,
      heroTitleAr: this.str(raw.heroTitleAr, DEFAULT_EARN_INCOME.heroTitleAr),
      heroTitleEn: this.str(raw.heroTitleEn, DEFAULT_EARN_INCOME.heroTitleEn),
      heroSubtitleAr: this.str(raw.heroSubtitleAr, DEFAULT_EARN_INCOME.heroSubtitleAr),
      heroSubtitleEn: this.str(raw.heroSubtitleEn, DEFAULT_EARN_INCOME.heroSubtitleEn),
      navBadgeAr: this.str(raw.navBadgeAr, DEFAULT_EARN_INCOME.navBadgeAr),
      navBadgeEn: this.str(raw.navBadgeEn, DEFAULT_EARN_INCOME.navBadgeEn),
      ctaAr: this.str(raw.ctaAr, DEFAULT_EARN_INCOME.ctaAr),
      ctaEn: this.str(raw.ctaEn, DEFAULT_EARN_INCOME.ctaEn),
      intro: {
        titleAr: this.str(intro.titleAr, DEFAULT_EARN_INCOME.intro.titleAr),
        titleEn: this.str(intro.titleEn, DEFAULT_EARN_INCOME.intro.titleEn),
        desc1Ar: this.str(intro.desc1Ar, DEFAULT_EARN_INCOME.intro.desc1Ar),
        desc1En: this.str(intro.desc1En, DEFAULT_EARN_INCOME.intro.desc1En),
        desc2Ar: this.str(intro.desc2Ar, DEFAULT_EARN_INCOME.intro.desc2Ar),
        desc2En: this.str(intro.desc2En, DEFAULT_EARN_INCOME.intro.desc2En),
        desc3Ar: this.str(intro.desc3Ar, DEFAULT_EARN_INCOME.intro.desc3Ar),
        desc3En: this.str(intro.desc3En, DEFAULT_EARN_INCOME.intro.desc3En),
      },
      howToStart: {
        titleAr: this.str(how.titleAr, DEFAULT_EARN_INCOME.howToStart.titleAr),
        titleEn: this.str(how.titleEn, DEFAULT_EARN_INCOME.howToStart.titleEn),
        steps,
      },
      first: {
        titleAr: this.str(first.titleAr, DEFAULT_EARN_INCOME.first.titleAr),
        titleEn: this.str(first.titleEn, DEFAULT_EARN_INCOME.first.titleEn),
        subtitleAr: this.str(first.subtitleAr, DEFAULT_EARN_INCOME.first.subtitleAr),
        subtitleEn: this.str(first.subtitleEn, DEFAULT_EARN_INCOME.first.subtitleEn),
        bulletsAr: this.strArr(first.bulletsAr, DEFAULT_EARN_INCOME.first.bulletsAr),
        bulletsEn: this.strArr(first.bulletsEn, DEFAULT_EARN_INCOME.first.bulletsEn),
      },
      second: {
        titleAr: this.str(second.titleAr, DEFAULT_EARN_INCOME.second.titleAr),
        titleEn: this.str(second.titleEn, DEFAULT_EARN_INCOME.second.titleEn),
        subtitleAr: this.str(second.subtitleAr, DEFAULT_EARN_INCOME.second.subtitleAr),
        subtitleEn: this.str(second.subtitleEn, DEFAULT_EARN_INCOME.second.subtitleEn),
        bulletsAr: this.strArr(second.bulletsAr, DEFAULT_EARN_INCOME.second.bulletsAr),
        bulletsEn: this.strArr(second.bulletsEn, DEFAULT_EARN_INCOME.second.bulletsEn),
      },
      timing: {
        titleAr: this.str(timing.titleAr, DEFAULT_EARN_INCOME.timing.titleAr),
        titleEn: this.str(timing.titleEn, DEFAULT_EARN_INCOME.timing.titleEn),
        subtitleAr: this.str(timing.subtitleAr, DEFAULT_EARN_INCOME.timing.subtitleAr),
        subtitleEn: this.str(timing.subtitleEn, DEFAULT_EARN_INCOME.timing.subtitleEn),
        bulletsAr: this.strArr(timing.bulletsAr, DEFAULT_EARN_INCOME.timing.bulletsAr),
        bulletsEn: this.strArr(timing.bulletsEn, DEFAULT_EARN_INCOME.timing.bulletsEn),
        footerAr: this.str(timing.footerAr, DEFAULT_EARN_INCOME.timing.footerAr),
        footerEn: this.str(timing.footerEn, DEFAULT_EARN_INCOME.timing.footerEn),
      },
      whyDifferent: {
        titleAr: this.str(why.titleAr, DEFAULT_EARN_INCOME.whyDifferent.titleAr),
        titleEn: this.str(why.titleEn, DEFAULT_EARN_INCOME.whyDifferent.titleEn),
        bulletsAr: this.strArr(why.bulletsAr, DEFAULT_EARN_INCOME.whyDifferent.bulletsAr),
        bulletsEn: this.strArr(why.bulletsEn, DEFAULT_EARN_INCOME.whyDifferent.bulletsEn),
      },
      imagine: {
        titleAr: this.str(imagine.titleAr, DEFAULT_EARN_INCOME.imagine.titleAr),
        titleEn: this.str(imagine.titleEn, DEFAULT_EARN_INCOME.imagine.titleEn),
        p1Ar: this.str(imagine.p1Ar, DEFAULT_EARN_INCOME.imagine.p1Ar),
        p1En: this.str(imagine.p1En, DEFAULT_EARN_INCOME.imagine.p1En),
        p2Ar: this.str(imagine.p2Ar, DEFAULT_EARN_INCOME.imagine.p2Ar),
        p2En: this.str(imagine.p2En, DEFAULT_EARN_INCOME.imagine.p2En),
      },
      statsLabels: {
        activeUsersAr: this.str(stats.activeUsersAr, DEFAULT_EARN_INCOME.statsLabels.activeUsersAr),
        activeUsersEn: this.str(stats.activeUsersEn, DEFAULT_EARN_INCOME.statsLabels.activeUsersEn),
        totalDistributedAr: this.str(stats.totalDistributedAr, DEFAULT_EARN_INCOME.statsLabels.totalDistributedAr),
        totalDistributedEn: this.str(stats.totalDistributedEn, DEFAULT_EARN_INCOME.statsLabels.totalDistributedEn),
        referralsAr: this.str(stats.referralsAr, DEFAULT_EARN_INCOME.statsLabels.referralsAr),
        referralsEn: this.str(stats.referralsEn, DEFAULT_EARN_INCOME.statsLabels.referralsEn),
      },
    };
  }

  private clip(value: unknown, fallback: string, max: number): string {
    const text = value !== undefined && value !== null ? String(value).trim() : '';
    if (!text) return fallback;
    return text.slice(0, max);
  }

  private clipList(value: unknown, fallback: string[]): string[] {
    if (!Array.isArray(value)) return [...fallback];
    return value
      .slice(0, 20)
      .map((item) => String(item ?? '').trim().slice(0, 500))
      .filter(Boolean);
  }

  private safeWhatsapp(value: unknown): string {
    const raw = value !== undefined && value !== null ? String(value) : '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) return DEFAULT_CAR_REPAIR.whatsappNumber;
    return `+${digits}`;
  }

  private mergeCarRepair(raw: Record<string, unknown>): CarRepairConfig {
    const d = DEFAULT_CAR_REPAIR;
    return {
      enabled: raw.enabled !== false,
      buttonLine1Ar: this.clip(raw.buttonLine1Ar, d.buttonLine1Ar, 300),
      buttonLine1En: this.clip(raw.buttonLine1En, d.buttonLine1En, 300),
      buttonLine2Ar: this.clip(raw.buttonLine2Ar, d.buttonLine2Ar, 300),
      buttonLine2En: this.clip(raw.buttonLine2En, d.buttonLine2En, 300),
      buttonLine3Ar: this.clip(raw.buttonLine3Ar, d.buttonLine3Ar, 300),
      buttonLine3En: this.clip(raw.buttonLine3En, d.buttonLine3En, 300),
      imageAltAr: this.clip(raw.imageAltAr, d.imageAltAr, 300),
      imageAltEn: this.clip(raw.imageAltEn, d.imageAltEn, 300),
      heroTitleAr: this.clip(raw.heroTitleAr, d.heroTitleAr, 300),
      heroTitleEn: this.clip(raw.heroTitleEn, d.heroTitleEn, 300),
      heroLeadAr: this.clip(raw.heroLeadAr, d.heroLeadAr, 2500),
      heroLeadEn: this.clip(raw.heroLeadEn, d.heroLeadEn, 2500),
      question1Ar: this.clip(raw.question1Ar, d.question1Ar, 300),
      question1En: this.clip(raw.question1En, d.question1En, 300),
      question2Ar: this.clip(raw.question2Ar, d.question2Ar, 300),
      question2En: this.clip(raw.question2En, d.question2En, 300),
      introAr: this.clip(raw.introAr, d.introAr, 2500),
      introEn: this.clip(raw.introEn, d.introEn, 2500),
      offersTitleAr: this.clip(raw.offersTitleAr, d.offersTitleAr, 300),
      offersTitleEn: this.clip(raw.offersTitleEn, d.offersTitleEn, 300),
      offersAr: this.clipList(raw.offersAr, d.offersAr),
      offersEn: this.clipList(raw.offersEn, d.offersEn),
      whyTitleAr: this.clip(raw.whyTitleAr, d.whyTitleAr, 300),
      whyTitleEn: this.clip(raw.whyTitleEn, d.whyTitleEn, 300),
      whyLeadAr: this.clip(raw.whyLeadAr, d.whyLeadAr, 2500),
      whyLeadEn: this.clip(raw.whyLeadEn, d.whyLeadEn, 2500),
      whyBodyAr: this.clip(raw.whyBodyAr, d.whyBodyAr, 2500),
      whyBodyEn: this.clip(raw.whyBodyEn, d.whyBodyEn, 2500),
      conditionsTitleAr: this.clip(raw.conditionsTitleAr, d.conditionsTitleAr, 300),
      conditionsTitleEn: this.clip(raw.conditionsTitleEn, d.conditionsTitleEn, 300),
      conditionsAr: this.clipList(raw.conditionsAr, d.conditionsAr),
      conditionsEn: this.clipList(raw.conditionsEn, d.conditionsEn),
      startTitleAr: this.clip(raw.startTitleAr, d.startTitleAr, 300),
      startTitleEn: this.clip(raw.startTitleEn, d.startTitleEn, 300),
      startAr: this.clipList(raw.startAr, d.startAr),
      startEn: this.clipList(raw.startEn, d.startEn),
      whatsappLabelAr: this.clip(raw.whatsappLabelAr, d.whatsappLabelAr, 300),
      whatsappLabelEn: this.clip(raw.whatsappLabelEn, d.whatsappLabelEn, 300),
      whatsappNumber: this.safeWhatsapp(raw.whatsappNumber),
      unavailableAr: this.clip(raw.unavailableAr, d.unavailableAr, 300),
      unavailableEn: this.clip(raw.unavailableEn, d.unavailableEn, 300),
    };
  }

  private merge(general: Record<string, unknown>): PlatformBrandingConfig {
    const contactsRaw = (general.contacts ?? {}) as Partial<PlatformContacts>;
    const earnRaw = (general.earnIncome ?? {}) as Record<string, unknown>;
    const carRaw = (general.carRepair ?? {}) as Record<string, unknown>;

    return {
      platformName: String(general.platformName ?? DEFAULTS.platformName),
      logoUrl: general.logoUrl ? String(general.logoUrl) : undefined,
      logoDarkUrl: general.logoDarkUrl ? String(general.logoDarkUrl) : undefined,
      faviconUrl: general.faviconUrl ? String(general.faviconUrl) : undefined,
      contactEmail: String(general.contactEmail ?? DEFAULTS.contactEmail),
      supportPhone: String(general.supportPhone ?? DEFAULTS.supportPhone),
      contacts: {
        customer: String(contactsRaw.customer ?? DEFAULT_CONTACTS.customer),
        merchant: String(contactsRaw.merchant ?? DEFAULT_CONTACTS.merchant),
        wholesale: String(contactsRaw.wholesale ?? DEFAULT_CONTACTS.wholesale),
        company: String(contactsRaw.company ?? DEFAULT_CONTACTS.company),
      },
      earnIncome: this.mergeEarnIncome(earnRaw),
      carRepair: this.mergeCarRepair(carRaw),
    };
  }
}
