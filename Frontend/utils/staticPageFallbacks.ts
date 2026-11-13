import { guestLanding } from '../data/locales/guest-landing';
import { legalPrivacy } from '../data/locales/legal-privacy';
import { common } from '../data/locales/common';
import { customerTermsAr, customerReturnPolicyAr } from '../data/customerTerms';
import { customerTermsEn } from '../data/customerTerms';
import { customerTermsEnText, customerReturnPolicyEnText } from '../data/legalEnglish';

type Section = { title: string; content: string | string[] };
type AboutPageCopy = typeof common.ar.home.about;

function formatSections(sections: Section[]): string {
  return sections
    .map((s) => {
      const lines = Array.isArray(s.content) ? s.content : [s.content];
      return `## ${s.title}\n${lines.map((l) => `• ${l.replace(/^•\s*/, '')}`).join('\n')}`;
    })
    .join('\n\n');
}

function formatAboutPage(a: AboutPageCopy): string {
  const bullets = (items: readonly string[]) => items.map((l) => `• ${l}`).join('\n');
  return [
    a.title,
    a.intro,
    bullets(a.highlights),
    a.company,
    `${a.sloganTitle}\n${a.slogan}`,
    `${a.missionTitle}\n${a.mission.join('\n\n')}`,
    `${a.guaranteesTitle}\n${bullets(a.guarantees)}`,
    `${a.philosophyTitle}\n${bullets(a.philosophy)}`,
    a.closing.join('\n\n'),
  ].join('\n\n');
}

function pickTerms(keywords: string[]): { ar: string; en: string } {
  const match = (sections: Section[], words: string[]) =>
    sections.filter((s) => words.some((w) => s.title.toLowerCase().includes(w.toLowerCase())));
  const ar = match(customerTermsAr as Section[], keywords);
  const en = match(customerTermsEn as Section[], keywords);
  return { ar: formatSections(ar), en: formatSections(en) };
}

export function getStaticPageFallback(slug: string): {
  titleAr: string;
  titleEn: string;
  contentAr: string;
  contentEn: string;
} | null {
  const arAbout = guestLanding.ar.about;
  const enAbout = guestLanding.en.about;

  switch (slug) {
    case 'about':
      return {
        titleAr: arAbout.title,
        titleEn: enAbout.title,
        contentAr: formatAboutPage(common.ar.home.about),
        contentEn: formatAboutPage(common.en.home.about),
      };
    case 'terms': {
      return {
        titleAr: 'الشروط والأحكام',
        titleEn: 'Terms & Conditions',
        contentAr: formatSections(customerTermsAr as Section[]),
        contentEn: customerTermsEnText,
      };
    }
    case 'privacy':
      return {
        titleAr: 'سياسة الخصوصية',
        titleEn: 'Privacy Policy',
        contentAr: formatSections(legalPrivacy.ar as Section[]),
        contentEn: formatSections(legalPrivacy.en as Section[]),
      };
    case 'return-policy': {
      return {
        titleAr: 'سياسة الاسترجاع والاستبدال',
        titleEn: 'Return & Refund Policy',
        contentAr: formatSections(customerReturnPolicyAr as Section[]),
        contentEn: customerReturnPolicyEnText,
      };
    }
    case 'payment-policy': {
      const t = pickTerms(['دفع', 'payment', 'رسوم']);
      return {
        titleAr: 'سياسة الدفع',
        titleEn: 'Payment Policy',
        contentAr: t.ar,
        contentEn: t.en,
      };
    }
    case 'shipping-policy': {
      const t = pickTerms(['شحن', 'shipping', 'توصيل']);
      return {
        titleAr: 'سياسة الشحن',
        titleEn: 'Shipping Policy',
        contentAr: t.ar,
        contentEn: t.en,
      };
    }
    case 'loyalty-policy':
      return {
        titleAr: 'سياسة برنامج الولاء',
        titleEn: 'Loyalty Program Policy',
        contentAr: [
          common.ar.loyaltySystem.title,
          common.ar.loyaltySystem.subtitle,
          common.ar.loyaltySystem.first.title,
          common.ar.loyaltySystem.second.title,
        ].join('\n\n'),
        contentEn: [
          common.en.loyaltySystem.title,
          common.en.loyaltySystem.subtitle,
          common.en.loyaltySystem.first.title,
          common.en.loyaltySystem.second.title,
        ].join('\n\n'),
      };
    default:
      return null;
  }
}
