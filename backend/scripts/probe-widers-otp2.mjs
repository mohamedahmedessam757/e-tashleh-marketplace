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

async function post(pathSeg, body) {
    const res = await fetch(`${api}/${pathSeg}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ token, ...body }),
    });
    const text = await res.text();
    console.log(`\n=== ${pathSeg} HTTP ${res.status} ===`);
    console.log(text.slice(0, 1200));
    return text;
}

async function getTemplates() {
    const res = await fetch(
        `${api}/getTemplates?token=${encodeURIComponent(token)}`,
    );
    const j = await res.json();
    const arr = Array.isArray(j) ? j : j.data || j.templates || [];
    const otps = arr.filter((x) =>
        String(x.name || x.template_name || '').includes('auth_otp'),
    );
    console.log('OTP templates count', otps.length);
    for (const t of otps) {
        console.log(
            JSON.stringify(
                {
                    name: t.name || t.template_name,
                    category: t.category,
                    language: t.language || t.lang,
                    status: t.status,
                    components: t.components || t.body || t.structure,
                },
                null,
                2,
            ).slice(0, 1500),
        );
    }
}

console.log({ phone });
await getTemplates();

// Ensure contact has otp_code custom field, then send WITHOUT extra API params
await post('makeContact', {
    phone,
    name: 'اختبار OTP',
    fields: { otp_code: '112233' },
});

await post('sendtemplatemessage', {
    phone,
    template_name: 'auth_otp_customer_ar_v2',
    template_language: 'ar',
    // intentionally no parameters — rely on Widers template setup mapping to otp_code
});

await post('sendtemplatemessage', {
    phone,
    template_name: 'auth_otp_customer_ar_v2',
    template_language: 'ar',
    parameters: ['112233'],
});

await post('sendtemplatemessage', {
    phone,
    template_name: 'txn_order_customer_ar_v2',
    template_language: 'ar',
    parameters: ['أحمد', 'ORD-TEST-1', 'قيد التجهيز'],
});
