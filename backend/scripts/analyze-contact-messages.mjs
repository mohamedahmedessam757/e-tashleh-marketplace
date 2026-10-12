#!/usr/bin/env node
/** Analyze all messages for contact — 0 sends. Find any success. */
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

const res = await fetch(`${api}/getMessages`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ token, contact_id: 3557165 }),
});
const j = await res.json();
const list = j.data || [];
console.log('total', list.length);

const byStatus = {};
const byError = {};
for (const m of list) {
  byStatus[m.status] = (byStatus[m.status] || 0) + 1;
  const e = m.error || '(none)';
  byError[e] = (byError[e] || 0) + 1;
}
console.log('byStatus', byStatus);
console.log('byError', byError);

const ok = list.filter((m) => !m.error);
console.log('\nsuccess-looking (no error):', ok.length);
for (const m of ok.slice(0, 10)) {
  console.log({
    id: m.id,
    status: m.status,
    fb: m.fb_message_id,
    created: m.created_at,
    value: String(m.value || '').slice(0, 60),
    components: String(m.components || '').slice(0, 120),
  });
}

console.log('\n--- newest 12 ---');
const newest = [...list].sort((a, b) => b.id - a.id).slice(0, 12);
for (const m of newest) {
  console.log({
    id: m.id,
    status: m.status,
    error: m.error,
    fb: m.fb_message_id,
    created: m.created_at,
    value: String(m.value || '').slice(0, 50).replace(/\n/g, ' '),
    components: String(m.components || '').slice(0, 160),
  });
}
