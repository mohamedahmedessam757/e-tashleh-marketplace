#!/usr/bin/env node
/**
 * Verifies the exact Nest auth-copy-code-v4 payload delivers on Widers.
 * Success = last_message contains the OTP code.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// Compile-free: duplicate the v4 shape (must match util)
function buildAuthOtpComponents(code) {
  return [
    { type: 'body', parameters: [{ type: 'text', text: code }] },
    {
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: code }],
    },
  ];
}

const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
const get = (k) => {
  const m = env.match(new RegExp(`^${k}=(.*)$`, 'm'));
  return m?.[1]?.replace(/^["']|["']$/g, '').trim();
};

const token = get('WIDERS_API_TOKEN');
const phone = get('WIDERS_TEST_PHONE');
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const api = base.endsWith('/api/wpbox') ? base : `${base}/api/wpbox`;
const code = String(880000 + Math.floor(Math.random() * 9999));

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

console.log('Sending Nest-equivalent auth-copy-code-v4, code=', code);
const send = await post('sendtemplatemessage', {
  phone,
  template_name: 'auth_otp_customer_ar_v2',
  template_language: 'ar',
  components: buildAuthOtpComponents(code),
});
console.log('send', { status: send.status, id: send.message_id, wamid: send.message_wamid });

await new Promise((r) => setTimeout(r, 4000));
const c = await post('makeContact', { phone, name: 'OTP Probe' });
const last = String(c.contact?.last_message || '');
const ok = last.includes(code);
console.log(ok ? '✅ SUCCESS — OTP delivered' : '❌ FAIL — code not in last_message');
console.log('last_message:', last.slice(0, 200).replace(/\n/g, ' | '));
process.exit(ok ? 0 : 1);
