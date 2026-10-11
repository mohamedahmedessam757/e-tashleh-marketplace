import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import {
  FinancialReportDocument,
  type FinancialReportDocumentProps,
} from '../components/dashboard/admin/reports/FinancialReportDocument';

async function waitForPaint(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
  await new Promise((resolve) => setTimeout(resolve, 400));
}

export async function downloadFinancialReportPdf(
  props: FinancialReportDocumentProps,
  filename: string,
): Promise<void> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '0';
  host.style.top = '0';
  host.style.opacity = '0';
  host.style.zIndex = '-1';
  host.style.pointerEvents = 'none';
  host.style.background = '#ffffff';
  document.body.appendChild(host);

  const root = createRoot(host);

  try {
    flushSync(() => {
      root.render(React.createElement(FinancialReportDocument, props));
    });
    await waitForPaint();

    const node = host.firstElementChild as HTMLElement | null;
    if (!node) throw new Error('Report document failed to render');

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
      allowTaint: false,
      backgroundColor: '#ffffff',
      width: captureWidth,
      windowWidth: captureWidth,
      onclone: (doc) => {
        const cloned = doc.querySelector('.rpt-print-root') as HTMLElement | null;
        if (cloned) cloned.style.transform = 'none';
      },
    });

    const imgData = canvas.toDataURL('image/png', 1.0);
    const landscape = captureWidth > 900;
    const pdf = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pageWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
  } finally {
    root.unmount();
    document.body.removeChild(host);
  }
}
