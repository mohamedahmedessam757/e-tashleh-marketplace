#!/usr/bin/env node
/**
 * After each send, read contact last_message to see which payload actually delivered.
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

async function post(seg, body) {
    const res = await fetch(`${api}/${seg}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, ...body }),
    });
    return res.json();
}

async function getContactLast() {
    // makeContact returns contact with last_message
    const r = await post('makeContact', { phone, name: 'probe' });
    return r.contact?.last_message || r.contact?.last_message || null;
}

const tests = [
    {
        label: 'ONLY parameters[code]',
        code: '111001',
        extra: { parameters: ['111001'] },
    },
    {
        label: 'ONLY body component',
        code: '111002',
        extra: {
            components: [
                { type: 'body', parameters: [{ type: 'text', text: '111002' }] },
            ],
        },
    },
    {
        label: 'body+url button (Nest current)',
        code: '111003',
        extra: {
            components: [
                { type: 'body', parameters: [{ type: 'text', text: '111003' }] },
                {
                    type: 'button',
                    sub_type: 'url',
                    index: '0',
                    parameters: [{ type: 'text', text: '111003' }],
                },
            ],
        },
    },
    {
        label: 'parameters[name,code] BAD',
        code: '111004',
        extra: { parameters: ['abd_alkarem', '111004'] },
    },
];

for (const t of tests) {
    console.log('\n---', t.label, '---');
    const send = await post('sendtemplatemessage', {
        phone,
        template_name: 'auth_otp_customer_ar_v2',
        template_language: 'ar',
        ...t.extra,
    });
    console.log('send', { status: send.status, id: send.message_id, wamid: send.message_wamid });
    // brief wait for async Meta
    await new Promise((r) => setTimeout(r, 2500));
    const last = await getContactLast();
    const delivered = typeof last === 'string' && last.includes(t.code);
    console.log('delivered?', delivered, '| last_message snippet:', String(last || '').slice(0, 120));
}
