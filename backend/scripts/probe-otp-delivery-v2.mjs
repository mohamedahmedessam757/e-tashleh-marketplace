#!/usr/bin/env node
/**
 * Success = contact.last_message contains the unique OTP code after wait.
 * Also prints last_log for Meta error details.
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
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const api = base.endsWith('/api/wpbox') ? base : `${base}/api/wpbox`;
const tmpl = 'auth_otp_customer_ar_v2';

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

async function contactSnapshot() {
  const r = await post('makeContact', { phone, name: 'OTP Probe' });
  return r.contact || {};
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

let seq = 770000 + Math.floor(Math.random() * 9000);

async function run(label, build) {
  const code = String(++seq);
  const payload = build(code);
  console.log(`\n=== ${label} | code=${code} ===`);
  console.log('payload keys:', Object.keys(payload));

  // Optional pre-step
  if (payload.__pre) {
    const pre = await payload.__pre(code);
    console.log('pre:', JSON.stringify(pre).slice(0, 200));
    delete payload.__pre;
  }

  const send = await post('sendtemplatemessage', {
    phone,
    template_name: tmpl,
    template_language: 'ar',
    ...payload,
  });
  console.log('send:', {
    status: send.status,
    id: send.message_id,
    wamid: send.message_wamid,
    message: send.message,
    error: send.error,
  });

  await sleep(3500);
  const c = await contactSnapshot();
  const last = String(c.last_message || '');
  const log = c.last_log;
  const ok = last.includes(code);
  console.log(ok ? '✅ DELIVERED' : '❌ NOT in last_message');
  console.log('last_message:', last.slice(0, 160).replace(/\n/g, ' | '));
  if (log) console.log('last_log:', typeof log === 'string' ? log.slice(0, 400) : JSON.stringify(log).slice(0, 400));
  if (c.fields) {
    console.log(
      'fields:',
      c.fields.map((f) => `${f.name}=${f.pivot?.value}`).join(', '),
    );
  }
  return ok;
}

const results = [];

// 0) Control: welcome should still work
{
  const code = 'CTRL';
  console.log('\n=== CTRL welcome ===');
  const send = await post('sendtemplatemessage', {
    phone,
    template_name: 'welcome_customer_ar_v2',
    template_language: 'ar',
    components: [{ type: 'body', parameters: [{ type: 'text', text: 'بروب' }] }],
  });
  console.log('welcome send', send.status, send.message_id, send.message_wamid);
  await sleep(3000);
  const c = await contactSnapshot();
  const last = String(c.last_message || '');
  console.log(last.includes('بروب') ? '✅ welcome DELIVERED' : '❌ welcome failed', last.slice(0, 120).replace(/\n/g, ' | '));
}

results.push([
  'A body-only',
  await run('A body-only', (code) => ({
    components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
  })),
]);

results.push([
  'B body+button Meta official',
  await run('B body+button Meta official', (code) => ({
    components: [
      { type: 'body', parameters: [{ type: 'text', text: code }] },
      {
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: code }],
      },
    ],
  })),
]);

results.push([
  'C parameters[code] only',
  await run('C parameters[code] only', (code) => ({
    parameters: [code],
  })),
]);

results.push([
  'D clear fields then body-only',
  await run('D clear fields then body-only', (code) => ({
    __pre: async () =>
      post('makeContact', {
        phone,
        name: 'OTP Probe',
        custom: { '1': '', otp_code: '' },
      }),
    components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
  })),
]);

results.push([
  'E contact otp_code field + empty send',
  await run('E contact otp_code field + empty send', (code) => ({
    __pre: async () =>
      post('makeContact', {
        phone,
        name: 'OTP Probe',
        custom: { otp_code: code, '1': code },
      }),
    // no components / parameters — rely on Widers field mapping
  })),
]);

results.push([
  'F contact field + parameters[]',
  await run('F contact field + parameters[]', (code) => ({
    __pre: async () =>
      post('makeContact', {
        phone,
        name: 'OTP Probe',
        custom: { otp_code: code },
      }),
    parameters: [],
  })),
]);

results.push([
  'G variables:[code]',
  await run('G variables:[code]', (code) => ({
    variables: [code],
  })),
]);

results.push([
  'H body+button otp subtype',
  await run('H body+button otp subtype', (code) => ({
    components: [
      { type: 'body', parameters: [{ type: 'text', text: code }] },
      {
        type: 'button',
        sub_type: 'otp',
        index: '0',
        parameters: [{ type: 'text', text: code }],
      },
    ],
  })),
]);

results.push([
  'I button-only url',
  await run('I button-only url', (code) => ({
    components: [
      {
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: code }],
      },
    ],
  })),
]);

results.push([
  'J body+button after clear fields',
  await run('J body+button after clear fields', (code) => ({
    __pre: async () =>
      post('makeContact', {
        phone,
        name: 'OTP Probe',
        custom: { '1': '', otp_code: '' },
      }),
    components: [
      { type: 'body', parameters: [{ type: 'text', text: code }] },
      {
        type: 'button',
        sub_type: 'url',
        index: '0',
        parameters: [{ type: 'text', text: code }],
      },
    ],
  })),
]);

console.log('\n======== SUMMARY ========');
for (const [label, ok] of results) {
  console.log(ok ? '✅' : '❌', label);
}
