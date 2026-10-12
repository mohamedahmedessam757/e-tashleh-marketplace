#!/usr/bin/env node
/**
 * Find which OTP payload Meta/Widers accepts without #132000.
 * Usage: node scripts/probe-widers-otp-fix.mjs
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
const code = String(Math.floor(100000 + Math.random() * 900000));
const templates = [
    'auth_otp_customer_ar_v2',
    'auth_otp_vendor_ar_v2',
    'auth_otp_admin_ar_v2',
];

async function send(label, template, extra) {
    const body = {
        token,
        phone,
        template_name: template,
        template_language: 'ar',
        ...extra,
    };
    const res = await fetch(`${api}/sendtemplatemessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
    });
    const text = await res.text();
    let parsed = {};
    try {
        parsed = JSON.parse(text);
    } catch {
        parsed = { raw: text };
    }
    const errHint =
        text.includes('132000') || text.includes('localizable')
            ? ' << PARAM MISMATCH'
            : '';
    console.log(
        `[${label}] ${template} → status=${parsed.status} id=${parsed.message_id} wamid=${parsed.message_wamid}${errHint}`,
    );
    if (parsed.status !== 'success' || text.includes('132000')) {
        console.log('  ', text.slice(0, 400));
    }
    return parsed;
}

console.log({ phone, code, api });

const template = templates[0];

// A: Meta official body+url button (what Nest currently sends first)
await send('A meta body+url', template, {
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

// B: body only — 1 param
await send('B body-only', template, {
    components: [{ type: 'body', parameters: [{ type: 'text', text: code }] }],
});

// C: button url only — 1 param
await send('C button-only', template, {
    components: [
        {
            type: 'button',
            sub_type: 'url',
            index: '0',
            parameters: [{ type: 'text', text: code }],
        },
    ],
});

// D: flat parameters 1
await send('D parameters[1]', template, { parameters: [code] });

// E: intentionally wrong — 2 flat params (should fail if sync)
await send('E parameters[2] BAD', template, { parameters: [code, code] });

// F: body with 2 params BAD
await send('F body-2 BAD', template, {
    components: [
        {
            type: 'body',
            parameters: [
                { type: 'text', text: 'name' },
                { type: 'text', text: code },
            ],
        },
    ],
});

// G: sub_type otp instead of url
await send('G body+otp-button', template, {
    components: [
        { type: 'body', parameters: [{ type: 'text', text: code }] },
        {
            type: 'button',
            sub_type: 'otp',
            index: '0',
            parameters: [{ type: 'text', text: code }],
        },
    ],
});

// H: parameters as string
await send('H parameters string', template, { parameters: code });

console.log('\nDone. Check Widers broadcast/logs for which succeeded vs #132000.');
console.log('Expected OTP code in WhatsApp if delivered:', code);
