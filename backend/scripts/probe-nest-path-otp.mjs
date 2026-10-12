#!/usr/bin/env node
/**
 * Reproduce Nest website path (1 OTP send only):
 * 1) makeContact with name field (like syncLead)
 * 2) send auth OTP body-only (dist) vs body+button (v4)
 * Verdict via message_wamid.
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
const phone = get('WIDERS_TEST_PHONE') || '+971525700525';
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

const mode = process.argv[2] || 'v4'; // v4 | bodyonly | legacy2
const code = String(550000 + Math.floor(Math.random() * 9999));

console.log('Step1 makeContact like Nest syncLead, name=عبدالكريم');
const mc = await post('makeContact', {
  phone,
  name: 'عبدالكريم',
  email: 'test@example.com',
  // Nest spreads fields onto body via Object.assign
  name_field_dup: 'عبدالكريم',
  // WhatsBiz custom fields:
  custom: { name: 'عبدالكريم', '1': 'عبدالكريم' },
});
console.log('makeContact', mc.status, mc.contact?.id);

let components;
let extra = {};
if (mode === 'legacy2') {
  // Old broken Nest: parameters [name, code]
  extra = { parameters: ['عبدالكريم', code] };
  console.log('Step2 LEGACY parameters[name,code] — expect #132000');
} else if (mode === 'bodyonly') {
  components = [{ type: 'body', parameters: [{ type: 'text', text: code }] }];
  console.log('Step2 body-only after makeContact+custom name');
} else {
  components = [
    { type: 'body', parameters: [{ type: 'text', text: code }] },
    {
      type: 'button',
      sub_type: 'url',
      index: '0',
      parameters: [{ type: 'text', text: code }],
    },
  ];
  console.log('Step2 auth-copy-code-v4 after makeContact+custom name');
}

const send = await post('sendtemplatemessage', {
  phone,
  template_name: 'auth_otp_customer_ar_v2',
  template_language: 'ar',
  ...(components ? { components } : {}),
  ...extra,
});

const ok = typeof send.message_wamid === 'string' && send.message_wamid.startsWith('wamid');
console.log(ok ? '✅ SUCCESS' : '❌ FAIL', {
  mode,
  code,
  id: send.message_id,
  wamid: send.message_wamid,
});

// Pull error from getMessages if fail
if (!ok && mc.contact?.id) {
  await new Promise((r) => setTimeout(r, 3000));
  const msgs = await post('getMessages', { contact_id: mc.contact.id });
  const m = (msgs.data || []).find((x) => x.id === send.message_id);
  console.log('log error:', m?.error || '(none)', '| comps:', String(m?.components || '').slice(0, 200));
}

process.exit(ok ? 0 : 1);
