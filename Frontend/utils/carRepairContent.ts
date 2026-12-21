import type { CarRepairConfig } from '../types/carRepair';

export const DEFAULT_CAR_REPAIR: CarRepairConfig = {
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

export interface CarRepairViewModel {
  enabled: boolean;
  buttonLine1: string;
  buttonLine2: string;
  buttonLine3: string;
  imageAlt: string;
  heroTitle: string;
  heroLead: string;
  question1: string;
  question2: string;
  intro: string;
  offersTitle: string;
  offers: string[];
  whyTitle: string;
  whyLead: string;
  whyBody: string;
  conditionsTitle: string;
  conditions: string[];
  startTitle: string;
  steps: string[];
  whatsappLabel: string;
  whatsappNumber: string;
  whatsappHref: string | null;
  unavailable: string;
}

function pick(ar: string, en: string, isAr: boolean): string {
  return isAr ? ar || en : en || ar;
}

function pickList(ar: string[], en: string[], isAr: boolean): string[] {
  const primary = isAr ? ar : en;
  const fallback = isAr ? en : ar;
  const source = primary.length > 0 ? primary : fallback;
  return source.map((item, index) => item || fallback[index] || '').filter(Boolean);
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function asList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return value.slice(0, 20).map((item) => String(item ?? ''));
}

export function mergeCarRepair(raw: Partial<CarRepairConfig> | null | undefined): CarRepairConfig {
  const src = raw ?? {};
  return {
    enabled: src.enabled !== false,
    buttonLine1Ar: asString(src.buttonLine1Ar, DEFAULT_CAR_REPAIR.buttonLine1Ar),
    buttonLine1En: asString(src.buttonLine1En, DEFAULT_CAR_REPAIR.buttonLine1En),
    buttonLine2Ar: asString(src.buttonLine2Ar, DEFAULT_CAR_REPAIR.buttonLine2Ar),
    buttonLine2En: asString(src.buttonLine2En, DEFAULT_CAR_REPAIR.buttonLine2En),
    buttonLine3Ar: asString(src.buttonLine3Ar, DEFAULT_CAR_REPAIR.buttonLine3Ar),
    buttonLine3En: asString(src.buttonLine3En, DEFAULT_CAR_REPAIR.buttonLine3En),
    imageAltAr: asString(src.imageAltAr, DEFAULT_CAR_REPAIR.imageAltAr),
    imageAltEn: asString(src.imageAltEn, DEFAULT_CAR_REPAIR.imageAltEn),
    heroTitleAr: asString(src.heroTitleAr, DEFAULT_CAR_REPAIR.heroTitleAr),
    heroTitleEn: asString(src.heroTitleEn, DEFAULT_CAR_REPAIR.heroTitleEn),
    heroLeadAr: asString(src.heroLeadAr, DEFAULT_CAR_REPAIR.heroLeadAr),
    heroLeadEn: asString(src.heroLeadEn, DEFAULT_CAR_REPAIR.heroLeadEn),
    question1Ar: asString(src.question1Ar, DEFAULT_CAR_REPAIR.question1Ar),
    question1En: asString(src.question1En, DEFAULT_CAR_REPAIR.question1En),
    question2Ar: asString(src.question2Ar, DEFAULT_CAR_REPAIR.question2Ar),
    question2En: asString(src.question2En, DEFAULT_CAR_REPAIR.question2En),
    introAr: asString(src.introAr, DEFAULT_CAR_REPAIR.introAr),
    introEn: asString(src.introEn, DEFAULT_CAR_REPAIR.introEn),
    offersTitleAr: asString(src.offersTitleAr, DEFAULT_CAR_REPAIR.offersTitleAr),
    offersTitleEn: asString(src.offersTitleEn, DEFAULT_CAR_REPAIR.offersTitleEn),
    offersAr: asList(src.offersAr, DEFAULT_CAR_REPAIR.offersAr),
    offersEn: asList(src.offersEn, DEFAULT_CAR_REPAIR.offersEn),
    whyTitleAr: asString(src.whyTitleAr, DEFAULT_CAR_REPAIR.whyTitleAr),
    whyTitleEn: asString(src.whyTitleEn, DEFAULT_CAR_REPAIR.whyTitleEn),
    whyLeadAr: asString(src.whyLeadAr, DEFAULT_CAR_REPAIR.whyLeadAr),
    whyLeadEn: asString(src.whyLeadEn, DEFAULT_CAR_REPAIR.whyLeadEn),
    whyBodyAr: asString(src.whyBodyAr, DEFAULT_CAR_REPAIR.whyBodyAr),
    whyBodyEn: asString(src.whyBodyEn, DEFAULT_CAR_REPAIR.whyBodyEn),
    conditionsTitleAr: asString(src.conditionsTitleAr, DEFAULT_CAR_REPAIR.conditionsTitleAr),
    conditionsTitleEn: asString(src.conditionsTitleEn, DEFAULT_CAR_REPAIR.conditionsTitleEn),
    conditionsAr: asList(src.conditionsAr, DEFAULT_CAR_REPAIR.conditionsAr),
    conditionsEn: asList(src.conditionsEn, DEFAULT_CAR_REPAIR.conditionsEn),
    startTitleAr: asString(src.startTitleAr, DEFAULT_CAR_REPAIR.startTitleAr),
    startTitleEn: asString(src.startTitleEn, DEFAULT_CAR_REPAIR.startTitleEn),
    startAr: asList(src.startAr, DEFAULT_CAR_REPAIR.startAr),
    startEn: asList(src.startEn, DEFAULT_CAR_REPAIR.startEn),
    whatsappLabelAr: asString(src.whatsappLabelAr, DEFAULT_CAR_REPAIR.whatsappLabelAr),
    whatsappLabelEn: asString(src.whatsappLabelEn, DEFAULT_CAR_REPAIR.whatsappLabelEn),
    whatsappNumber: asString(src.whatsappNumber, DEFAULT_CAR_REPAIR.whatsappNumber),
    unavailableAr: asString(src.unavailableAr, DEFAULT_CAR_REPAIR.unavailableAr),
    unavailableEn: asString(src.unavailableEn, DEFAULT_CAR_REPAIR.unavailableEn),
  };
}

export function whatsappHrefFromNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) return null;
  return `https://wa.me/${digits}`;
}

export function toCarRepairView(cfg: CarRepairConfig, isAr: boolean): CarRepairViewModel {
  return {
    enabled: cfg.enabled,
    buttonLine1: pick(cfg.buttonLine1Ar, cfg.buttonLine1En, isAr),
    buttonLine2: pick(cfg.buttonLine2Ar, cfg.buttonLine2En, isAr),
    buttonLine3: pick(cfg.buttonLine3Ar, cfg.buttonLine3En, isAr),
    imageAlt: pick(cfg.imageAltAr, cfg.imageAltEn, isAr),
    heroTitle: pick(cfg.heroTitleAr, cfg.heroTitleEn, isAr),
    heroLead: pick(cfg.heroLeadAr, cfg.heroLeadEn, isAr),
    question1: pick(cfg.question1Ar, cfg.question1En, isAr),
    question2: pick(cfg.question2Ar, cfg.question2En, isAr),
    intro: pick(cfg.introAr, cfg.introEn, isAr),
    offersTitle: pick(cfg.offersTitleAr, cfg.offersTitleEn, isAr),
    offers: pickList(cfg.offersAr, cfg.offersEn, isAr),
    whyTitle: pick(cfg.whyTitleAr, cfg.whyTitleEn, isAr),
    whyLead: pick(cfg.whyLeadAr, cfg.whyLeadEn, isAr),
    whyBody: pick(cfg.whyBodyAr, cfg.whyBodyEn, isAr),
    conditionsTitle: pick(cfg.conditionsTitleAr, cfg.conditionsTitleEn, isAr),
    conditions: pickList(cfg.conditionsAr, cfg.conditionsEn, isAr),
    startTitle: pick(cfg.startTitleAr, cfg.startTitleEn, isAr),
    steps: pickList(cfg.startAr, cfg.startEn, isAr),
    whatsappLabel: pick(cfg.whatsappLabelAr, cfg.whatsappLabelEn, isAr),
    whatsappNumber: cfg.whatsappNumber,
    whatsappHref: whatsappHrefFromNumber(cfg.whatsappNumber),
    unavailable: pick(cfg.unavailableAr, cfg.unavailableEn, isAr),
  };
}
