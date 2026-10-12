/**
 * Phase 0 diagnose — read-only WhatsAppMessageLog + notifications.
 */
import { createStandalonePrismaClient } from '../src/prisma/create-standalone-client';

const prisma = createStandalonePrismaClient();

function classify(row: {
  errorCode?: string | null;
  errorMessage?: string | null;
  deliveryStatus?: string | null;
  externalMessageId?: string | null;
}) {
  if (!row) return 'MISSING_TRIGGER_OR_SKIPPED';
  const code = String(row.errorCode || '');
  const status = String(row.deliveryStatus || '');
  if (code === '131026' || /undeliverable/i.test(row.errorMessage || '')) {
    return 'DELIVERY_131026';
  }
  if (status === 'FAILED' || status === 'failed') {
    return 'API_FAIL_OR_DELIVERY_FAIL';
  }
  if (['SENT', 'DELIVERED', 'READ', 'sent', 'delivered', 'read'].includes(status)) {
    return 'OK_SENT';
  }
  if (!row.externalMessageId) return 'API_FAIL';
  return `UNKNOWN_${status || 'nostatus'}`;
}

async function main() {
  const logs = await prisma.whatsAppMessageLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 30,
    select: {
      templateName: true,
      phone: true,
      deliveryStatus: true,
      errorCode: true,
      errorMessage: true,
      createdAt: true,
      externalMessageId: true,
      metadata: true,
    },
  });

  const notifs = await prisma.notification.findMany({
    where: {
      OR: [{ type: 'SUCCESS' }, { type: 'ORDER' }, { type: 'SHIPMENT_UPDATE' }],
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      type: true,
      titleAr: true,
      recipientRole: true,
      metadata: true,
      createdAt: true,
    },
  });

  console.log('=== WIDERS Phase 0 diagnose ===\n');
  console.log('Recent WhatsAppMessageLog (30):');
  for (const l of logs) {
    const meta = l.metadata as Record<string, unknown> | null;
    console.log(
      JSON.stringify({
        at: l.createdAt,
        template: l.templateName,
        phone: l.phone,
        status: l.deliveryStatus,
        errorCode: l.errorCode,
        classification: classify(l),
        wamid: l.externalMessageId?.slice?.(0, 28) || null,
        familyMeta: meta?.familyBase ?? null,
      }),
    );
  }

  const byTemplate: Record<string, { n: number; classes: Record<string, number> }> = {};
  for (const l of logs) {
    const t = l.templateName || '(none)';
    byTemplate[t] = byTemplate[t] || { n: 0, classes: {} };
    byTemplate[t].n += 1;
    const c = classify(l);
    byTemplate[t].classes[c] = (byTemplate[t].classes[c] || 0) + 1;
  }
  console.log('\nBy template:');
  console.log(JSON.stringify(byTemplate, null, 2));

  console.log('\nRecent SUCCESS/ORDER/SHIPMENT notifications (20):');
  for (const n of notifs) {
    const meta = n.metadata as Record<string, unknown> | null;
    console.log(
      JSON.stringify({
        at: n.createdAt,
        type: n.type,
        role: n.recipientRole,
        titleAr: n.titleAr,
        docType: meta?.docType ?? null,
      }),
    );
  }

  const welcome = logs.find((l) => (l.templateName || '').includes('welcome_vendor'));
  const orderTxn = logs.find((l) => (l.templateName || '').includes('txn_order'));
  const activationNotif = notifs.find((n) => {
    const meta = n.metadata as Record<string, unknown> | null;
    return n.type === 'SUCCESS' && meta?.docType === 'store_activation';
  });
  const orderNotif = notifs.find((n) => n.type === 'ORDER');

  console.log('\n=== Scenario verdict ===');
  console.log(
    JSON.stringify(
      {
        activate_store: {
          notificationFound: Boolean(activationNotif),
          whatsappLogFound: Boolean(welcome),
          classification: activationNotif
            ? welcome
              ? classify(welcome)
              : 'SKIPPED_OR_NO_LOG'
            : 'MISSING_TRIGGER_OR_NO_RECENT_NOTIF',
        },
        create_order: {
          notificationFound: Boolean(orderNotif),
          whatsappLogFound: Boolean(orderTxn),
          classification: orderNotif
            ? orderTxn
              ? classify(orderTxn)
              : 'SKIPPED_OR_NO_LOG'
            : 'MISSING_TRIGGER_OR_NO_RECENT_NOTIF',
        },
      },
      null,
      2,
    ),
  );
}

main()
  .catch((e) => {
    console.error('ERR', e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
