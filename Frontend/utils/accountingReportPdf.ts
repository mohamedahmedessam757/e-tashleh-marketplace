import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AccountingReportDocument, type AccountingReportPayload } from '../components/dashboard/admin/reports/AccountingReportDocument';

const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;

export async function downloadAccountingReportPdf(report: AccountingReportPayload, isAr: boolean): Promise<void> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => {
      root.render(React.createElement(AccountingReportDocument, { report, isAr }));
    });
    await new Promise((resolve) => setTimeout(resolve, 400));
    const node = host.firstElementChild as HTMLElement | null;
    if (!node) throw new Error('Accounting report failed to render');
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf'),
    ]);
    const canvas = await html2canvas(node, {
      scale: 2,
      logging: false,
      useCORS: true,
      backgroundColor: '#ffffff',
      windowWidth: 794,
    });
    const img = canvas.toDataURL('image/png', 1.0);
    const imgWidth = A4_WIDTH_PT;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
    let heightLeft = imgHeight;
    let position = 0;
    pdf.addImage(img, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= A4_HEIGHT_PT;
    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(img, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= A4_HEIGHT_PT;
    }
    pdf.save(`accounting-${report.reportId}.pdf`);
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }
}
