#!/usr/bin/env node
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

async function post(endpoint, body) {
  const res = await fetch(`${api}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  const text = await res.text();
  let j;
  try { j = JSON.parse(text); } catch { j = { raw: text }; }
  return { status: res.status, j };
}

async function getJson(endpoint, qs = {}) {
  const u = new URL(`${api}/${endpoint}`);
  u.searchParams.set('token', token);
  for (const [k, v] of Object.entries(qs)) u.searchParams.set(k, String(v));
  const res = await fetch(u);
  const text = await res.text();
  let j;
  try { j = JSON.parse(text); } catch { j = { raw: text }; }
  return { status: res.status, j };
}

const focus = /auth_otp|welcome_customer|txn_order_customer/;

console.log('=== getTemplates ===');
const t = await getJson('getTemplates');
const list = t.j?.data || t.j?.templates || t.j;
const arr = Array.isArray(list) ? list : Array.isArray(list?.data) ? list.data : [];
console.log('count', arr.length, 'keys', Object.keys(t.j || {}));

for (const tmpl of arr) {
  const name = tmpl.name || tmpl.template_name;
  if (!name || !focus.test(name)) continue;
  console.log('\n----', name, 'lang=', tmpl.language || tmpl.language_code, 'cat=', tmpl.category, 'status=', tmpl.status);
  console.log(JSON.stringify(tmpl.components || tmpl, null, 2).slice(0, 3000));
}

console.log('\n=== getCampaigns ===');
const c = await getJson('getCampaigns');
console.log(JSON.stringify(c.j, null, 2).slice(0, 4000));

console.log('\n=== makeContact probe ===');
const mc = await post('makeContact', {
  phone,
  name: 'OTP Probe',
  custom: { otp_code: '112233', '1': '112233' },
});
console.log(JSON.stringify(mc.j, null, 2).slice(0, 1500));
