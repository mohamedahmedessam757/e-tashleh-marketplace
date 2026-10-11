export type Language = 'ar' | 'en';

export type TermsSection = { title: string; content: string[] };

const termsCache: Partial<Record<Language, TermsSection[]>> = {};

function sectionsFromEnglish(text: string): TermsSection[] {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const sections: TermsSection[] = [];
  let title: string | null = null;
  let buf: string[] = [];
  const flush = () => {
    if (!title) return;
    const content = buf.filter(Boolean);
    if (content.length) sections.push({ title, content });
    buf = [];
  };
  const preamble: string[] = [];
  let started = false;
  for (const line of lines) {
    const numbered = line.match(/^(\d+)\.\s+(.+)$/);
    const isHeading = Boolean(numbered && numbered[2].length <= 90 && !/[.!?]$/.test(numbered[2]));
    if (isHeading && numbered) {
      started = true;
      flush();
      title = numbered[2].trim();
      continue;
    }
    if (!started) preamble.push(line);
    else buf.push(line);
  }
  flush();
  if (preamble.length) {
    sections.unshift({ title: preamble[0], content: preamble.slice(1) });
  }
  return sections.filter((section) => section.content.length > 0);
}

export async function loadTermsContent(lang: Language): Promise<TermsSection[]> {
  if (termsCache[lang]) return termsCache[lang]!;

  if (lang === 'en') {
    const { customerTermsEnText } = await import('./legalEnglish');
    const content = sectionsFromEnglish(customerTermsEnText);
    termsCache[lang] = content;
    return content;
  }

  const mod = await import('./customerTerms');
  termsCache[lang] = mod.customerTermsAr;
  return mod.customerTermsAr;
}
