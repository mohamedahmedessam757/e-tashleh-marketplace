#!/usr/bin/env node
/**
 * Phase 1 — Platform notification path probe (NOT raw Widers sendtemplatemessage).
 *
 * 1) Unit-check resolveTemplateFamily for each family (local, no network).
 * 2) Optional: POST /widers/test/notification-path with admin JWT
 *    (requires running Nest + ADMIN_TOKEN + RECIPIENT_USER_ID).
 *
 * Usage:
 *   node scripts/probe-platform-notification-path.mjs
 *   ADMIN_TOKEN=... RECIPIENT_USER_ID=... API_URL=https://api... node scripts/probe-platform-notification-path.mjs --send
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

function loadEnv() {
  try {
    const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    const get = (k) => {
      const m = env.match(new RegExp(`^${k}=(.*)$`, 'm'));
      return m?.[1]?.replace(/^["']|["']$/g, '').trim();
    };
    return get;
  } catch {
    return () => undefined;
  }
}

const get = loadEnv();
const doSend = process.argv.includes('--send');

/** Mirror of mapper expectations (must stay in sync with notificationPayloadForFamily). */
const CASES = [
  {
    family: 'welcome_vendor',
    role: 'MERCHANT',
    input: {
      type: 'SUCCESS',
      recipientRole: 'MERCHANT',
      titleAr: 'تم تفعيل متجرك',
      titleEn: 'Activated',
      messageAr: 'ok',
      messageEn: 'ok',
      metadata: { docType: 'store_activation' },
    },
  },
  {
    family: 'txn_order_customer',
    role: 'CUSTOMER',
    input: {
      type: 'ORDER',
      recipientRole: 'CUSTOMER',
      titleAr: 'طلب',
      titleEn: 'Order',
      messageAr: 'ok',
      messageEn: 'ok',
    },
  },
  {
    family: 'txn_order_merchant',
    role: 'MERCHANT',
    input: {
      type: 'ORDER',
      recipientRole: 'MERCHANT',
      titleAr: 'طلب',
      titleEn: 'Order',
      messageAr: 'ok',
      messageEn: 'ok',
    },
  },
  {
    family: 'txn_shipment_customer',
    role: 'CUSTOMER',
    input: {
      type: 'SHIPMENT_UPDATE',
      recipientRole: 'CUSTOMER',
      titleAr: 'شحن',
      titleEn: 'Ship',
      messageAr: 'ok',
      messageEn: 'ok',
    },
  },
  {
    family: 'txn_shipment_merchant',
    role: 'MERCHANT',
    input: {
      type: 'SHIPMENT_UPDATE',
      recipientRole: 'MERCHANT',
      titleAr: 'شحن',
      titleEn: 'Ship',
      messageAr: 'ok',
      messageEn: 'ok',
    },
  },
  {
    family: 'txn_invoice_customer',
    role: 'CUSTOMER',
    opts: { hasInvoice: true },
    input: {
      type: 'payment',
      recipientRole: 'CUSTOMER',
      titleAr: 'فاتورة',
      titleEn: 'Invoice',
      messageAr: 'ok',
      messageEn: 'ok',
      metadata: { invoiceNumber: 'INV-1' },
    },
  },
  {
    family: 'txn_invoice_merchant',
    role: 'MERCHANT',
    opts: { hasInvoice: true },
    input: {
      type: 'payment',
      recipientRole: 'MERCHANT',
      titleAr: 'فاتورة',
      titleEn: 'Invoice',
      messageAr: 'ok',
      messageEn: 'ok',
      metadata: { invoiceNumber: 'INV-1' },
    },
  },
  {
    family: 'txn_waybill_customer',
    role: 'CUSTOMER',
    input: {
      type: 'order_update',
      recipientRole: 'CUSTOMER',
      titleAr: 'بوليصة الشحن',
      titleEn: 'Waybill',
      messageAr: 'تم إصدار بوليصة',
      messageEn: 'Waybill issued',
    },
  },
  {
    family: 'txn_waybill_merchant',
    role: 'MERCHANT',
    input: {
      type: 'order_update',
      recipientRole: 'MERCHANT',
      titleAr: 'بوليصة الشحن',
      titleEn: 'Waybill',
      messageAr: 'تم إصدار بوليصة',
      messageEn: 'Waybill issued',
    },
  },
  {
    family: 'txn_document_vendor',
    role: 'MERCHANT',
    input: {
      type: 'DOC_EXPIRY',
      recipientRole: 'MERCHANT',
      titleAr: 'مستند',
      titleEn: 'Doc',
      messageAr: 'ok',
      messageEn: 'ok',
      metadata: { docType: 'LICENSE' },
    },
  },
  {
    family: 'txn_verification_customer',
    role: 'CUSTOMER',
    input: {
      type: 'ORDER',
      recipientRole: 'CUSTOMER',
      titleAr: 'توثيق',
      titleEn: 'Verification',
      messageAr: 'ok',
      messageEn: 'ok',
      metadata: { verification: true },
    },
  },
  {
    family: 'txn_verification_vendor',
    role: 'MERCHANT',
    input: {
      type: 'ORDER',
      recipientRole: 'MERCHANT',
      titleAr: 'توثيق',
      titleEn: 'Verification',
      messageAr: 'ok',
      messageEn: 'ok',
      metadata: { verification: true },
    },
  },
];

async function loadMapper() {
  // Prefer compiled dist; fallback to tsx-less dynamic via spawning unit test
  const distPath = path.join(
    __dirname,
    '..',
    'dist',
    'widers',
    'whatsapp-notification.mapper.js',
  );
  if (fs.existsSync(distPath)) {
    return require(distPath);
  }
  // Run mapper checks via spawning jest/vitest is heavy — inline duplicate check message
  console.warn(
    'dist/ mapper not found — run `npx nest build` or `npx vitest run whatsapp-notification.mapper.spec` for full mapper verify.',
  );
  return null;
}

async function main() {
  console.log('=== Phase 1: platform notification path probe ===\n');

  const mapper = await loadMapper();
  const mapperResults = [];
  if (mapper?.resolveTemplateFamily) {
    for (const c of CASES) {
      const got = mapper.resolveTemplateFamily(c.input, c.role, c.opts);
      const ok = got === c.family;
      mapperResults.push({ family: c.family, got, ok });
      console.log(ok ? '✅' : '❌', 'mapper', c.family, ok ? '' : `→ got ${got}`);
    }
  } else {
    console.log('⏭  Skipping inline mapper (no dist). Unit tests cover this.');
  }

  if (!doSend) {
    console.log(
      '\nDry run only. To send via Nest NotificationsService:\n' +
        '  ADMIN_TOKEN=<jwt> RECIPIENT_USER_ID=<uuid> API_URL=<api> node scripts/probe-platform-notification-path.mjs --send\n' +
        'Also probe OTP separately with existing auth probes.\n',
    );
    const failed = mapperResults.filter((r) => r.ok === false);
    process.exit(failed.length ? 1 : 0);
  }

  const token = process.env.ADMIN_TOKEN || get('ADMIN_TOKEN');
  const recipientId = process.env.RECIPIENT_USER_ID || get('RECIPIENT_USER_ID');
  const apiUrl = (process.env.API_URL || get('API_URL') || 'http://127.0.0.1:3000').replace(
    /\/$/,
    '',
  );

  if (!token || !recipientId) {
    console.error('Need ADMIN_TOKEN and RECIPIENT_USER_ID for --send');
    process.exit(1);
  }

  // Send in small batches to avoid rate limit (20/min)
  const batches = [
    ['welcome_vendor'],
    ['txn_order_customer', 'txn_order_merchant'],
    ['txn_shipment_customer', 'txn_shipment_merchant'],
    ['txn_invoice_customer', 'txn_invoice_merchant'],
    ['txn_waybill_customer', 'txn_waybill_merchant'],
    ['txn_document_vendor', 'txn_verification_customer', 'txn_verification_vendor'],
  ];

  const all = [];
  for (const families of batches) {
    console.log('\nBatch:', families.join(', '));
    const res = await fetch(`${apiUrl}/widers/test/notification-path`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ recipientId, families }),
    });
    const json = await res.json();
    console.log(JSON.stringify(json, null, 2));
    all.push(json);
    await new Promise((r) => setTimeout(r, 3500));
  }

  // Fetch logs
  const logsRes = await fetch(`${apiUrl}/widers/message-logs?limit=30`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const logs = await logsRes.json();
  console.log('\nRecent message-logs:');
  console.log(JSON.stringify(logs, null, 2));

  const outPath = path.join(__dirname, 'probe-platform-notification-path-results.json');
  fs.writeFileSync(outPath, JSON.stringify({ batches: all, logs }, null, 2));
  console.log('\nWrote', outPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
