/**
 * Diagnose Meta 131026 vs API accept: send 1 template, wait, pull Widers getMessages error.
 */
import 'dotenv/config';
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

const phones = process.argv.slice(2).filter((a) => a.startsWith('+'));
const targets = phones.length
  ? phones
  : [get('WIDERS_TEST_PHONE'), '+966565048183'].filter(Boolean);

async function post(seg, body) {
  const res = await fetch(`${api}/${seg}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, ...body }),
  });
  return res.json();
}

async function probeOne(phone) {
  console.log('\n====', phone, '====');
  const mc = await post('makeContact', { phone, name: 'probe131026' });
  const contactId = mc.contact?.id;
  console.log('contact', contactId || mc);

  const send = await post('sendtemplatemessage', {
    phone,
    template_name: 'welcome_vendor_ar_v2',
    template_language: 'ar',
    components: [{ type: 'body', parameters: [{ type: 'text', text: 'اختبار' }] }],
  });
  console.log('API immediate:', {
    message_id: send.message_id,
    wamid: send.message_wamid,
    status: send.status,
    error: send.error || null,
  });

  if (!contactId) return;

  await new Promise((r) => setTimeout(r, 5000));
  const msgs = await post('getMessages', { contact_id: contactId });
  const row = (msgs.data || []).find((m) => String(m.id) === String(send.message_id));
  console.log('Delivery after 5s:', {
    id: row?.id,
    status: row?.status,
    error: row?.error || null,
  });
}

for (const p of targets) {
  await probeOne(p);
}
