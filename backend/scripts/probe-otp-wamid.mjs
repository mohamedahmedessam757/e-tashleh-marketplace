#!/usr/bin/env node
/**
 * Success = message_wamid is a real wamid.* string (WhatsBizAPI docs).
 * status:success + wamid:null means Meta rejected asynchronously (#132000 etc).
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

async function send(label, body) {
    const res = await fetch(`${api}/sendtemplatemessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, phone, ...body }),
    });
    const j = await res.json();
    const ok = typeof j.message_wamid === 'string' && j.message_wamid.startsWith('wamid');
    console.log(
        `${ok ? '✅ SUCCESS' : '❌ FAIL   '} | ${label} | status=${j.status} id=${j.message_id} wamid=${j.message_wamid}`,
    );
    if (!ok && j.message) console.log('   msg:', String(j.message).slice(0, 200));
    if (!ok && j.error) console.log('   err:', JSON.stringify(j.error).slice(0, 300));
    return { ok, j };
}

const code = '889900';

console.log({ phone, api, code });

// Control: welcome template (1 body param) — proves pipeline works
await send('CTRL welcome_customer body name', {
    template_name: 'welcome_customer_ar_v2',
    template_language: 'ar',
    components: [
        { type: 'body', parameters: [{ type: 'text', text: 'اختبار' }] },
    ],
});

await send('CTRL welcome parameters[name]', {
    template_name: 'welcome_customer_ar_v2',
    template_language: 'ar',
    parameters: ['اختبار'],
});

// OTP variants
const otp = 'auth_otp_customer_ar_v2';

await send('OTP body-only', {
    template_name: otp,
    template_language: 'ar',
    components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
});

await send('OTP body+url button', {
    template_name: otp,
    template_language: 'ar',
    components: [
        { type: 'body', parameters: [{ type: 'text', text: code }] },
        {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: code }],
        },
    ],
});

await send('OTP button-only url', {
    template_name: otp,
    template_language: 'ar',
    components: [
        {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: code }],
        },
    ],
});

await send('OTP parameters[code]', {
    template_name: otp,
    template_language: 'ar',
    parameters: [code],
});

await send('OTP body+button index 0 both', {
    template_name: otp,
    template_language: 'ar',
    components: [
        { type: 'body', parameters: [{ type: 'text', text: code }] },
        {
            type: 'button',
            sub_type: 'url',
            index: 0,
            parameters: [{ type: 'text', text: code }],
        },
    ],
});

// Try txn control with 3 params
await send('CTRL txn_order 3 params', {
    template_name: 'txn_order_customer_ar_v2',
    template_language: 'ar',
    components: [
        {
            type: 'body',
            parameters: [
                { type: 'text', text: 'أحمد' },
                { type: 'text', text: 'ORD-1' },
                { type: 'text', text: 'تم التجهيز' },
            ],
        },
    ],
});

console.log('\nDone. Only ✅ SUCCESS lines have real Meta wamid.');
