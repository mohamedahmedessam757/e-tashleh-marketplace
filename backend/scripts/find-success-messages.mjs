#!/usr/bin/env node
/** Find any historically successful messages across contacts — 0 OTP sends. */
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

const contactsRes = await fetch(
  `${api}/getContacts?token=${encodeURIComponent(token)}`,
);
const contactsJson = await contactsRes.json();
const contacts = contactsJson.contacts || [];
console.log('contacts', contacts.length);

// Prefer contacts with chat / not our probe
const candidates = contacts
  .filter((c) => c.id !== 3557165)
  .sort((a, b) => (b.has_chat || 0) - (a.has_chat || 0))
  .slice(0, 8);

let foundSuccess = false;
for (const c of candidates) {
  const j = await post('getMessages', { contact_id: c.id });
  const list = j.data || [];
  if (!list.length) continue;
  const ok = list.filter((m) => !m.error && m.fb_message_id);
  const anyOk = list.filter((m) => !m.error);
  const errs = {};
  for (const m of list) {
    const e = m.error || '(none)';
    errs[e] = (errs[e] || 0) + 1;
  }
  console.log({
    id: c.id,
    name: c.name,
    phone: c.phone,
    msgs: list.length,
    noError: anyOk.length,
    withFbId: ok.length,
    errs,
  });
  if (anyOk.length) {
    foundSuccess = true;
    const sample = anyOk[0];
    console.log(
      'SUCCESS SAMPLE',
      JSON.stringify(
        {
          id: sample.id,
          status: sample.status,
          fb: sample.fb_message_id,
          components: sample.components,
          value: String(sample.value || '').slice(0, 100),
          campaign_id: sample.campaign_id,
        },
        null,
        2,
      ),
    );
    break;
  }
}

if (!foundSuccess) console.log('No successful messages found in sampled contacts');
