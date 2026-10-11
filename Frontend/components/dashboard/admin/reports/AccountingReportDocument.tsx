import React from 'react';

export interface AccountingColumn {
  key: string;
  labelAr: string;
  labelEn: string;
  money?: boolean;
}

export interface AccountingSection {
  id: string;
  titleAr: string;
  titleEn: string;
  columns: AccountingColumn[];
  rows: Record<string, unknown>[];
}

export interface AccountingReportPayload {
  reportId: string;
  titleAr: string;
  titleEn: string;
  generatedAt: string;
  currency: string;
  period: { start: string | null; end: string | null };
  notes: { ar: string; en: string }[];
  cards: { key: string; labelAr: string; labelEn: string; value: number | string; money?: boolean }[];
  columns: AccountingColumn[];
  rows: Record<string, unknown>[];
  sections: AccountingSection[];
  total: number;
  truncated: boolean;
}

const GOLD = '#B8860B';
const GOLD_LIGHT = '#D4AF37';
const INK = '#111827';
const MUTED = '#6b7280';

function money(value: unknown, isAr: boolean): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return value == null ? '' : String(value);
  return new Intl.NumberFormat(isAr ? 'ar-AE' : 'en-AE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function cell(row: Record<string, unknown>, column: AccountingColumn, isAr: boolean): string {
  if (column.key === 'labelAr') return String(isAr ? row.labelAr : row.labelEn || row.labelAr || '');
  if (column.key === 'treatmentAr') return String(isAr ? row.treatmentAr : row.treatmentEn || row.treatmentAr || '');
  if (column.key === 'shippingClass' && !isAr) return String(row.shippingClassEn || row.shippingClass || '');
  if (column.key === 'carrierName' && !isAr) return String(row.carrierNameEn || row.carrierName || '');
  if (column.key === 'description' && !isAr) return String(row.descriptionEn || row.description || '');
  const value = row[column.key];
  if (column.money) return `${money(value, isAr)} AED`;
  return value == null ? '' : String(value);
}

const PAGE_COLUMNS = 6;

function columnGroups(columns: AccountingColumn[]): AccountingColumn[][] {
  if (columns.length <= PAGE_COLUMNS) return [columns];
  const lead = columns.slice(0, 2);
  const rest = columns.slice(2);
  const size = PAGE_COLUMNS - lead.length;
  const groups: AccountingColumn[][] = [];
  for (let index = 0; index < rest.length; index += size) {
    groups.push([...lead, ...rest.slice(index, index + size)]);
  }
  return groups;
}

function TableBlock({
  columns,
  rows,
  isAr,
}: {
  columns: AccountingColumn[];
  rows: Record<string, unknown>[];
  isAr: boolean;
}) {
  const groups = columnGroups(columns);
  return (
    <div>
      {groups.map((group, groupIndex) => (
        <div key={group.map((column) => column.key).join('-')} style={{ marginTop: groupIndex ? 14 : 0 }}>
          {groups.length > 1 && (
            <div style={{ fontSize: 10, color: MUTED, fontWeight: 800, marginBottom: 6 }}>
              {isAr ? `جزء ${groupIndex + 1} من ${groups.length}` : `Part ${groupIndex + 1} of ${groups.length}`}
            </div>
          )}
          <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: 9 }}>
            <thead>
              <tr>
                {group.map((column) => (
                  <th
                    key={column.key}
                    style={{
                      textAlign: isAr ? 'right' : 'left',
                      background: GOLD,
                      color: '#fff',
                      padding: '8px 6px',
                      fontWeight: 800,
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere',
                      wordBreak: 'break-word',
                    }}
                  >
                    {isAr ? column.labelAr : column.labelEn}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} style={{ background: index % 2 ? '#FBF6E8' : '#fff' }}>
                  {group.map((column) => (
                    <td
                      key={column.key}
                      style={{
                        padding: '7px 6px',
                        borderBottom: '1px solid #eee',
                        color: INK,
                        textAlign: isAr ? 'right' : 'left',
                        fontWeight: column.money ? 700 : 500,
                        whiteSpace: 'normal',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word',
                        verticalAlign: 'top',
                      }}
                    >
                      {cell(row, column, isAr)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

export const AccountingReportDocument: React.FC<{ report: AccountingReportPayload; isAr: boolean }> = ({
  report,
  isAr,
}) => {
  const issued = new Date(report.generatedAt).toLocaleString(isAr ? 'ar-AE' : 'en-AE');
  const period = `${report.period.start ? new Date(report.period.start).toLocaleDateString(isAr ? 'ar-AE' : 'en-AE') : '—'} — ${
    report.period.end ? new Date(report.period.end).toLocaleDateString(isAr ? 'ar-AE' : 'en-AE') : '—'
  }`;
  return (
    <div className="rpt-print-root" dir={isAr ? 'rtl' : 'ltr'} style={{ width: 794, maxWidth: 794, background: '#fff', color: INK, overflow: 'visible' }}>
      <div style={{ height: 8, background: `linear-gradient(90deg, ${GOLD}, ${GOLD_LIGHT})` }} />
      <div style={{ padding: '28px 32px 36px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img src="/logo.webp" alt="E-Tashleh" crossOrigin="anonymous" style={{ width: 56, height: 56, objectFit: 'contain' }} />
            <div>
              <div style={{ fontSize: 11, color: MUTED, fontWeight: 700 }}>E-Tashleh.net — ELLIPP FZ LLC</div>
              <div style={{ fontSize: 22, fontWeight: 900, color: GOLD, marginTop: 4 }}>
                {isAr ? report.titleAr : report.titleEn}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 11, color: MUTED, textAlign: isAr ? 'left' : 'right' }}>
            <div>{isAr ? 'تاريخ الإصدار' : 'Issued'}: {issued}</div>
            <div>{isAr ? 'الفترة' : 'Period'}: {period}</div>
            <div>{isAr ? 'العملة' : 'Currency'}: {report.currency}</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 22 }}>
          {report.cards.map((card) => (
            <div key={card.key} style={{ border: '1px solid #f0e2b8', borderRadius: 12, padding: '10px 12px', background: '#fffaf0' }}>
              <div style={{ fontSize: 10, color: MUTED, fontWeight: 700 }}>{isAr ? card.labelAr : card.labelEn}</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: INK, marginTop: 4 }}>
                {card.money === false ? String(card.value) : `${money(card.value, isAr)} AED`}
              </div>
            </div>
          ))}
        </div>
        {report.notes.map((note, index) => (
          <p key={index} style={{ fontSize: 11, color: MUTED, lineHeight: 1.6, marginTop: 14 }}>
            {isAr ? note.ar : note.en}
          </p>
        ))}
        <div style={{ marginTop: 18 }}>
          <TableBlock columns={report.columns} rows={report.rows} isAr={isAr} />
        </div>
        {report.sections.map((section) => (
          <div key={section.id} style={{ marginTop: 22 }}>
            <div style={{ fontSize: 13, fontWeight: 900, color: GOLD, marginBottom: 8 }}>
              {isAr ? section.titleAr : section.titleEn}
            </div>
            <TableBlock columns={section.columns} rows={section.rows} isAr={isAr} />
          </div>
        ))}
        {report.truncated && (
          <p style={{ fontSize: 11, color: '#92400e', marginTop: 12 }}>
            {isAr ? `الملف يعرض أول الصفوف من أصل ${report.total}.` : `This file shows the first rows of ${report.total}.`}
          </p>
        )}
      </div>
    </div>
  );
};
