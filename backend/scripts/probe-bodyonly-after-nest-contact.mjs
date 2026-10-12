#!/usr/bin/env node
/** 1 send: Nest makeContact field spread style + body-only (current dist). */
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

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

const code = '561122';
// Exact Nest makeContact shape (Object.assign fields onto body)
await post('makeContact', {
  phone,
  name: 'عبدالكريم',
  email: 'probe@example.com',
  name: 'عبدالكريم', // duplicate like fields.name
  preferred_language: 'ar',
  registration_stage: 'lead',
});

const send = await post('sendtemplatemessage', {
  phone,
  template_name: 'auth_otp_customer_ar_v2',
  template_language: 'ar',
  components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
});
const ok = typeof send.message_wamid === 'string' && send.message_wamid.startsWith('wamid');
console.log(ok ? '✅ body-only OK' : '❌ body-only FAIL', send.message_id, send.message_wamid);
if (!ok) {
  await new Promise((r) => setTimeout(r, 2500));
  const mc = await post('makeContact', { phone, name: 'عبدالكريم' });
  const msgs = await post('getMessages', { contact_id: mc.contact.id });
  const m = (msgs.data || []).find((x) => x.id === send.message_id);
  console.log('error', m?.error, 'comps', m?.components);
}
