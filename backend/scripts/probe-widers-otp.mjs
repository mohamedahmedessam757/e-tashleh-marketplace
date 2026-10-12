#!/usr/bin/env node
/**
 * Probe which sendtemplatemessage payload shape Meta/Widers accepts for AUTH OTP.
 * Usage: node scripts/probe-widers-otp.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '..', '.env');
const env = fs.readFileSync(envPath, 'utf8');
const get = (k) => {
    const m = env.match(new RegExp(`^${k}=(.*)$`, 'm'));
    return m?.[1]?.replace(/^["']|["']$/g, '').trim();
};

const token = get('WIDERS_API_TOKEN');
const phone = get('WIDERS_TEST_PHONE');
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const url = base.endsWith('/api/wpbox')
    ? `${base}/sendtemplatemessage`
    : `${base}/api/wpbox/sendtemplatemessage`;
const code = '847291';
const template = process.argv[2] || 'auth_otp_customer_ar_v2';

if (!token || !phone) {
    console.error('WIDERS_API_TOKEN and WIDERS_TEST_PHONE required in .env');
    process.exit(1);
}

async function trySend(label, extra) {
    const body = {
        token,
        phone,
        template_name: template,
        template_language: 'ar',
        ...extra,
    };
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    console.log(`\n=== ${label} HTTP ${res.status} ===`);
    console.log(text.slice(0, 900));
}

console.log({ phone, url, template });

await trySend('A parameters array 1', { parameters: [code] });
await trySend('B variables array 1', { variables: [code] });
await trySend('C components body only', {
    components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
});
await trySend('D components body+url button', {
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
await trySend('E components button only', {
    components: [
        {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: code }],
        },
    ],
});
await trySend('F no params', {});
await trySend('G parameters csv string', { parameters: code });
await trySend('H components body named otp_code', {
    components: [
        {
            type: 'body',
            parameters: [{ type: 'text', text: code, parameter_name: 'otp_code' }],
        },
    ],
});
