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

const phone = process.argv[2] || '+966565048183';
const mc = await post('makeContact', { phone, name: 'ABD' });
const msgs = await post('getMessages', { contact_id: mc.contact.id });
const recent = (msgs.data || []).slice(0, 30).map((m) => ({
  id: m.id,
  status: m.status,
  error: m.error,
  created: m.created_at || m.created || m.time,
  comps: String(m.components || m.template_name || '').slice(0, 80),
}));
console.log('contact', mc.contact?.id);
console.log(JSON.stringify(recent, null, 2));

const failed = recent.filter((m) => m.error);
console.log('\nFailed count:', failed.length, '/', recent.length);
if (failed[0]) console.log('Sample error:', JSON.stringify(failed[0].error, null, 2));
