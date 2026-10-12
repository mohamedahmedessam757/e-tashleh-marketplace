#!/usr/bin/env node
/** Prove sanitizer rebuild from legacy [name,code] still delivers (1 body param). */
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
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const api = base.endsWith('/api/wpbox') ? base : `${base}/api/wpbox`;

function extractAuthOtpCode({ bodyParameters, components }) {
  const texts = [];
  for (const c of components || []) {
    for (const p of c.parameters || []) {
      const t = String(p.text || '').trim();
      if (t) texts.push(t);
    }
  }
  for (const p of bodyParameters || []) {
    const t = String(p || '').trim();
    if (t) texts.push(t);
  }
  const numeric = texts.filter((t) => /^\d{4,8}$/.test(t));
  if (numeric.length) return numeric[numeric.length - 1];
  return texts[texts.length - 1] || null;
}

function buildAuthOtpComponents(code) {
  return [
    { type: 'body', parameters: [{ type: 'text', text: code }] },
    { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
  ];
}

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

async function check(label, template, buildInbound) {
  const code = String(900000 + Math.floor(Math.random() * 9999));
  const inbound = buildInbound(code);
  const rebuiltCode = extractAuthOtpCode(inbound);
  const components = buildAuthOtpComponents(rebuiltCode);
  console.log(`\n${label} | inbound→${rebuiltCode} | template=${template}`);
  const send = await post('sendtemplatemessage', {
    phone,
    template_name: template,
    template_language: 'ar',
    components,
  });
  await new Promise((r) => setTimeout(r, 3500));
  const c = await post('makeContact', { phone, name: 'OTP Probe' });
  const last = String(c.contact?.last_message || '');
  const ok = last.includes(code);
  console.log(ok ? '✅ DELIVERED' : '❌ FAIL', 'id=', send.message_id, last.slice(0, 80).replace(/\n/g, ' '));
  return ok;
}

const results = [];
results.push(
  await check('legacy parameters[name,code] rebuilt', 'auth_otp_customer_ar_v2', (code) => ({
    bodyParameters: ['abd_alkarem', code],
  })),
);
results.push(
  await check('vendor v4', 'auth_otp_vendor_ar_v2', (code) => ({
    components: buildAuthOtpComponents(code),
  })),
);
results.push(
  await check('admin v4', 'auth_otp_admin_ar_v2', (code) => ({
    components: buildAuthOtpComponents(code),
  })),
);

console.log('\n========');
console.log(results.every(Boolean) ? '✅ ALL SUCCESS' : '❌ SOME FAILED');
process.exit(results.every(Boolean) ? 0 : 1);
