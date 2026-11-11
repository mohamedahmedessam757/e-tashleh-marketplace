export type SecondPartyData = {
  companyName?: string;
  managerName?: string;
  crNumber?: string;
  licenseNumber?: string;
  licenseExpiry?: string;
  emirate?: string;
  hqEmirate?: string;
  country?: string;
};

/** The vendor agreement states the second party is a UAE company; kept in `country` for older contract versions. */
export const SECOND_PARTY_COUNTRY = 'الإمارات العربية المتحدة';

export type SignatureData = {
  signedName?: string;
  email?: string;
  phone?: string;
  address?: string;
  date?: string;
};

const SECOND_PARTY_REFERENCE_AR =
  'ويشار إليها في هذا العقد بـ (الطرف الثاني) أو المتجر أو المورد أو البائع الأصيل، بحسب ما يقتضيه سياق النص. ويشار إلى الطرفين مجتمعين بـ ((الطرفين)).';

const SECOND_PARTY_REFERENCE_EN =
  'The Second Party is referred to in this contract as (the Second Party), the store, the supplier, or the original seller, as the context of the text requires. The parties together are referred to as ((the Parties)).';

/** Inserts the second-party reference once, immediately before the preamble heading. */
export function withSecondPartyReference(templateText: string, lang: string): string {
  if (!templateText) return '';
  const isAr = lang === 'ar';
  const clause = isAr ? SECOND_PARTY_REFERENCE_AR : SECOND_PARTY_REFERENCE_EN;
  const marker = isAr ? 'ويشار إليها في هذا العقد بـ (الطرف الثاني)' : 'referred to in this contract as (the Second Party)';
  if (templateText.includes(marker)) return templateText;

  const heading = isAr
    ? /(^|\n)[ \t]*(التمهيد|مقدمة)[ \t:：]*$/m
    : /(^|\n)[ \t]*(Preamble|Introduction)\b/i;
  const found = heading.exec(templateText);
  if (!found || found.index == null) return templateText;

  const at = found.index + (found[1] ? found[1].length : 0);
  return `${templateText.slice(0, at)}${clause}\n\n${templateText.slice(at)}`;
}

export function bakeContractTemplate(
  templateText: string,
  lang: string,
  firstPartyConfig: Record<string, string> = {},
  secondParty: SecondPartyData = {},
  signature: SignatureData = {},
): string {
  if (!templateText) return '';
  let text = withSecondPartyReference(templateText, lang);

  const fp = firstPartyConfig || {};
  text = text.replace(/{{FIRST_PARTY_NAME_AR}}/g, fp.companyNameAr || '');
  text = text.replace(/{{FIRST_PARTY_NAME_EN}}/g, fp.companyNameEn || '');
  text = text.replace(/{{FIRST_PARTY_CR}}/g, fp.crNumber || '');
  text = text.replace(/{{FIRST_PARTY_LICENSE}}/g, fp.licenseNumber || '');
  text = text.replace(/{{FIRST_PARTY_EXPIRY}}/g, fp.licenseExpiry || '');
  text = text.replace(/{{FIRST_PARTY_HQ_AR}}/g, fp.headquartersAr || '');
  text = text.replace(/{{FIRST_PARTY_HQ_EN}}/g, fp.headquartersEn || '');

  text = text.replace(/{{CUSTOMER_COMPANY_NAME}}/g, secondParty.companyName || '___________');
  text = text.replace(/{{CUSTOMER_CR}}/g, secondParty.crNumber || '___________');
  text = text.replace(/{{CUSTOMER_LICENSE}}/g, secondParty.licenseNumber || '___________');
  text = text.replace(/{{CUSTOMER_EXPIRY}}/g, secondParty.licenseExpiry || '___________');
  text = text.replace(/{{CUSTOMER_NAME}}/g, secondParty.managerName || '___________');
  text = text.replace(/{{CUSTOMER_EMIRATE}}/g, secondParty.emirate || '___________');
  text = text.replace(/{{CUSTOMER_HQ_EMIRATE}}/g, secondParty.hqEmirate || '___________');
  text = text.replace(/{{CUSTOMER_COUNTRY}}/g, secondParty.country || '___________');
  text = text.replace(/{{CUSTOMER_PHONE}}/g, signature.phone || '___________');
  text = text.replace(/{{CUSTOMER_EMAIL}}/g, signature.email || '___________');
  text = text.replace(/{{CUSTOMER_ADDRESS}}/g, signature.address || '___________');
  text = text.replace(
    /{{CURRENT_DATE}}/g,
    new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US'),
  );

  return text;
}
