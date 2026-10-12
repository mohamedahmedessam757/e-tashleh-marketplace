/**
 * One send each for shipment templates with {{4}} = absolute dashboard deep-link.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
const get = (k) => {
  const m = env.match(new RegExp(`^${k}=(.*)$`, 'm'));
  return m?.[1]?.replace(/^["']|["']$/g, '').trim();
};

const token = get('WIDERS_API_TOKEN');
const phone = get('WIDERS_TEST_PHONE');
const frontend = (get('FRONTEND_URL') || 'https://e-tashleh.net').replace(/\/$/, '');
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const api = base.endsWith('/api/wpbox') ? base : `${base}/api/wpbox`;

const SAMPLE_ORDER = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

const TEMPLATES = [
  {
    name: 'txn_shipment_customer_ar_v2',
    body: [
      'عبدالكريم',
      'ORD-TEST-1',
      'تم الشحن | رقم التتبع: TRK-PROBE-1',
      `${frontend}/dashboard/order-details/${SAMPLE_ORDER}?tab=waybills`,
    ],
  },
  {
    name: 'txn_shipment_merchant_ar_v2',
    body: [
      'عبدالكريم',
      'ORD-TEST-1',
      'تم الشحن | رقم التتبع: TRK-PROBE-1',
      `${frontend}/dashboard/explore-offer/${SAMPLE_ORDER}?tab=waybills`,
    ],
  },
];

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

console.log('Phone:', phone);
console.log('Frontend:', frontend);
console.log('Templates:', TEMPLATES.length, '(shipment deep-link {{4}})\n');

const results = [];
for (const t of TEMPLATES) {
  const send = await post('sendtemplatemessage', {
    phone,
    template_name: t.name,
    template_language: 'ar',
    components: [
      {
        type: 'body',
        parameters: t.body.map((text) => ({ type: 'text', text })),
      },
    ],
  });
  const ok =
    typeof send.message_wamid === 'string' && send.message_wamid.startsWith('wamid');
  const row = {
    name: t.name,
    ok,
    url: t.body[3],
    wamid: send.message_wamid,
    error: send.error || send.message || null,
  };
  results.push(row);
  console.log(
    ok ? 'OK' : 'FAIL',
    t.name,
    `| {{4}}=${t.body[3].slice(0, 60)}…`,
    ok ? '' : JSON.stringify(send).slice(0, 180),
  );
  await sleep(1200);
}

console.log('\n======== SUMMARY ========');
console.log(`OK ${results.filter((r) => r.ok).length}/${results.length}`);
for (const r of results) {
  console.log(r.ok ? 'OK' : 'FAIL', r.name, r.url);
}
process.exit(results.every((r) => r.ok) ? 0 : 1);
