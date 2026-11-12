import React from 'react';

interface StaticPageBodyProps {
  content: string;
  className?: string;
}

type LegalBlock = { kind: 'heading' | 'paragraph' | 'rule'; text: string };

function isHeading(line: string): boolean {
  const text = line.trim();
  if (!text || text.length > 90) return false;
  if (/[.!?؟]$/.test(text)) return false;
  if (/^───+$/.test(text)) return false;
  if (/^البند\s*\(\s*[\d٠-٩]+\s*\)/.test(text)) return true;
  if (/^Clause\s*\(\s*\d+\s*\)/i.test(text)) return true;
  if (/^\d+\.\s+\S/.test(text) && !/[:：]$/.test(text)) return true;
  if (/^(أولًا|اولاً|أولاً|ثانياً|ثانيًا|التمهيد|مقدمة|الخاتمة|إقرار الطرف الثاني|السياسات والملاحق|الملاحق والسياسات)([\s:：]|$)/.test(text)) return true;
  if (/^(Preamble|Introduction|Article|Section|Annex|Annexes|First|Second|Secondly)\b/i.test(text)) return true;
  if (/^[A-Z][A-Za-z0-9 ,/&()-]{2,70}$/.test(text) && !text.includes(',')) return true;
  return false;
}

export function splitLegalBlocks(content: string): LegalBlock[] {
  const lines = String(content || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const blocks: LegalBlock[] = [];
  for (const line of lines) {
    if (/^───+$/.test(line)) {
      blocks.push({ kind: 'rule', text: '' });
      continue;
    }
    blocks.push({ kind: isHeading(line) ? 'heading' : 'paragraph', text: line });
  }
  return blocks;
}

/** Readable legal copy: headings are larger and heavier, body stays bold with open line spacing. */
export const LegalText: React.FC<StaticPageBodyProps> = ({ content, className = '' }) => {
  const blocks = React.useMemo(() => splitLegalBlocks(content), [content]);
  return (
    <div className={`space-y-4 ${className}`}>
      {blocks.map((block, index) => {
        if (block.kind === 'rule') {
          return <hr key={index} className="border-white/10 my-2" />;
        }
        if (block.kind === 'heading') {
          return (
            <h3 key={index} className="text-lg md:text-xl font-black text-gold-400 leading-snug pt-3">
              {block.text}
            </h3>
          );
        }
        return (
          <p key={index} className="text-base md:text-lg font-bold text-white leading-8">
            {block.text}
          </p>
        );
      })}
    </div>
  );
};

export const StaticPageBody: React.FC<StaticPageBodyProps> = ({ content, className = '' }) => (
  <LegalText content={content} className={className} />
);
