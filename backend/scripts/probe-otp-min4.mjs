#!/usr/bin/env node
/**
 * Max 4 sends. Success signal = last_log does NOT contain error / is null-or-success.
 * Do NOT trust last_message alone (Widers may render template text even on Meta failure).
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
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

async function snap() {
  const r = await post('makeContact', { phone, name: 'OTP Probe' });
  const c = r.contact || {};
  return {
    last_message: String(c.last_message || '').slice(0, 120),
    last_log: c.last_log,
    last_value: c.last_value,
    updated_at: c.updated_at,
  };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function analyzeLog(log) {
  if (log == null || log === '') return { failed: false, summary: 'empty/null last_log' };
  const s = typeof log === 'string' ? log : JSON.stringify(log);
  const failed =
    /"code"\s*:\s*1\d{2}/.test(s) ||
    /Invalid parameter/i.test(s) ||
    /OAuthException/i.test(s) ||
    /localizable_params/i.test(s) ||
    /#132000|#100/.test(s);
  return { failed, summary: s.slice(0, 350) };
}

const tests = [
  {
    label: '1 body-only',
    body: (code) => ({
      components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
    }),
  },
  {
    label: '2 body+button url',
    body: (code) => ({
      components: [
        { type: 'body', parameters: [{ type: 'text', text: code }] },
        {
          type: 'button',
          sub_type: 'url',
          index: '0',
          parameters: [{ type: 'text', text: code }],
        },
      ],
    }),
  },
  {
    label: '3 welcome control (should work)',
    template: 'welcome_customer_ar_v2',
    body: () => ({
      components: [{ type: 'body', parameters: [{ type: 'text', text: 'تجربة' }] }],
    }),
  },
  {
    label: '4 body-only no name in contact',
    pre: async () => post('makeContact', { phone, name: phone }),
    body: (code) => ({
      components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
    }),
  },
];

console.log('Baseline snap:');
console.log(await snap());

for (let i = 0; i < tests.length; i++) {
  const t = tests[i];
  const code = String(910000 + i);
  console.log(`\n======== ${t.label} | code=${code} ========`);
  if (t.pre) {
    await t.pre();
  }
  const send = await post('sendtemplatemessage', {
    phone,
    template_name: t.template || tmpl,
    template_language: 'ar',
    ...t.body(code),
  });
  console.log('HTTP:', {
    status: send.status,
    id: send.message_id,
    wamid: send.message_wamid,
    message: send.message,
  });
  await sleep(4000);
  const s = await snap();
  const logInfo = analyzeLog(s.last_log);
  console.log('last_message:', s.last_message.replace(/\n/g, ' | '));
  console.log('last_log analysis:', logInfo.failed ? '❌ FAIL signal' : '✅ no error in last_log');
  console.log('last_log:', logInfo.summary);
  console.log('last_value:', s.last_value);
}
