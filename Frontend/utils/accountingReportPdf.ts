import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { AccountingReportDocument, type AccountingReportPayload } from '../components/dashboard/admin/reports/AccountingReportDocument';

export async function downloadAccountingReportPdf(report: AccountingReportPayload, isAr: boolean): Promise<void> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '0';
  host.style.top = '0';
  host.style.opacity = '0';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  host.style.background = '#ffffff';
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
    const captureWidth = Math.max(node.scrollWidth, node.offsetWidth, 794);
    node.style.width = `${captureWidth}px`;
    const canvas = await html2canvas(node, {
      scale: 2,
      logging: false,
      useCORS: true,
      backgroundColor: '#ffffff',
      width: captureWidth,
      windowWidth: captureWidth,
    });
    const landscape = captureWidth > 900;
    const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const img = canvas.toDataURL('image/png', 1.0);
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;
    pdf.addImage(img, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(img, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }
    pdf.save(`accounting-${report.reportId}.pdf`);
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }
}
