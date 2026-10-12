#!/usr/bin/env node
/**
 * Exactly 2 sends max:
 * 1) welcome → real Nest contact adb_alkarem (proves pipeline)
 * 2) OTP body+button → same contact (only if #1 ok, else OTP body-only)
 * Then read getMessages for verdict (status/error/fb_message_id).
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
const phone = '+971525700525'; // adb_alkarem — real Nest OTP target
const contactId = 3557150;
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const api = base.endsWith('/api/wpbox') ? base : `${base}/api/wpbox`;

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

async function latest() {
  const j = await post('getMessages', { contact_id: contactId });
  const list = [...(j.data || [])].sort((a, b) => b.id - a.id);
  return list[0];
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

console.log('Send 1/2: welcome_customer to', phone);
const s1 = await post('sendtemplatemessage', {
  phone,
  template_name: 'welcome_customer_ar_v2',
  template_language: 'ar',
  components: [{ type: 'body', parameters: [{ type: 'text', text: 'عبدالكريم' }] }],
});
console.log('HTTP', { status: s1.status, id: s1.message_id, wamid: s1.message_wamid });
await sleep(5000);
let m = await latest();
console.log('Result1', {
  id: m?.id,
  error: m?.error,
  fb: m?.fb_message_id,
  components: m?.components,
  value: String(m?.value || '').slice(0, 80),
});

const welcomeOk = m && !m.error && m.fb_message_id;
const code = '448821';

console.log('\nSend 2/2: auth OTP', welcomeOk ? 'body+button' : 'body-only', code);
const otpComponents = welcomeOk
  ? [
      { type: 'body', parameters: [{ type: 'text', text: code }] },
      {
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: code }],
      },
    ]
  : [{ type: 'body', parameters: [{ type: 'text', text: code }] }];

const s2 = await post('sendtemplatemessage', {
  phone,
  template_name: 'auth_otp_customer_ar_v2',
  template_language: 'ar',
  components: otpComponents,
});
console.log('HTTP', { status: s2.status, id: s2.message_id, wamid: s2.message_wamid });
await sleep(5000);
m = await latest();
console.log('Result2', {
  id: m?.id,
  error: m?.error,
  fb: m?.fb_message_id,
  components: m?.components,
  value: String(m?.value || '').slice(0, 80),
});

const otpOk = m && !m.error && String(m.value || '').includes(code);
console.log('\nVERDICT:', otpOk ? 'OTP SUCCESS' : 'OTP FAILED', '| welcome:', welcomeOk ? 'OK' : 'FAILED');
process.exit(otpOk ? 0 : 1);
