#!/usr/bin/env node
/** Read recent messages for test contact — 0 new sends. */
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
const contactId = 3557165;

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

const payloads = [
  { contact_id: contactId },
  { contact_id: contactId, limit: 20 },
  { contact_id: String(contactId) },
  { contact_id: contactId, page: 1 },
];

for (const p of payloads) {
  console.log('\n--- try', JSON.stringify(p));
  const j = await post('getMessages', p);
  const keys = Object.keys(j || {});
  console.log('keys', keys, 'status', j.status, 'message', j.message);
  const list = j.messages || j.data || j.items || j.logs || [];
  if (Array.isArray(list) && list.length) {
    console.log('count', list.length);
    for (const m of list.slice(0, 8)) {
      console.log(
        JSON.stringify(
          {
            id: m.id,
            status: m.status,
            error: m.error || m.error_message || m.fb_error,
            wamid: m.message_wamid || m.wamid,
            created: m.created_at || m.timestamp,
            body: String(m.body || m.message || m.content || '').slice(0, 80),
            raw_keys: Object.keys(m),
          },
          null,
          0,
        ),
      );
    }
    // dump first full message for schema
    console.log('FULL first:', JSON.stringify(list[0], null, 2).slice(0, 2000));
    break;
  } else {
    console.log(JSON.stringify(j).slice(0, 500));
  }
}
