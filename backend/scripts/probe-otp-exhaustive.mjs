#!/usr/bin/env node
/**
 * Exhaustive OTP send probe — print exact request + response.
 * Goal: find ANY payload Meta accepts for auth_otp_*_ar_v2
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

async function apiPost(seg, body) {
    const res = await fetch(`${api}/${seg}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ token, ...body }),
    });
    const text = await res.text();
    let json;
    try {
        json = JSON.parse(text);
    } catch {
        json = { raw: text };
    }
    return { http: res.status, json, text };
}

async function apiGet(seg) {
    const res = await fetch(`${api}/${seg}?token=${encodeURIComponent(token)}`);
    return res.json();
}

const code = '778899';
const template = 'auth_otp_customer_ar_v2';

console.log('=== env ===', { phone, api, template, code });

// Discover endpoints / campaigns
try {
    const camps = await apiGet('getCampaigns');
    console.log('\n=== getCampaigns ===');
    console.log(JSON.stringify(camps, null, 2).slice(0, 2000));
} catch (e) {
    console.log('getCampaigns failed', e.message);
}

const variants = [
    {
        name: 'V1 body-only',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            components: [
                { type: 'body', parameters: [{ type: 'text', text: code }] },
            ],
        },
    },
    {
        name: 'V2 body+url button (Meta official)',
        body: {
            phone,
            template_name: template,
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
        },
    },
    {
        name: 'V3 button-url-only',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            components: [
                {
                    type: 'button',
                    sub_type: 'url',
                    index: '0',
                    parameters: [{ type: 'text', text: code }],
                },
            ],
        },
    },
    {
        name: 'V4 language ar_EG body-only',
        body: {
            phone,
            template_name: template,
            template_language: 'ar_EG',
            components: [
                { type: 'body', parameters: [{ type: 'text', text: code }] },
            ],
        },
    },
    {
        name: 'V5 parameters object keyed',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            parameters: { '1': code },
        },
    },
    {
        name: 'V6 body_parameters alias',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            body_parameters: [code],
        },
    },
    {
        name: 'V7 components uppercase BODY',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            components: [
                { type: 'BODY', parameters: [{ type: 'text', text: code }] },
            ],
        },
    },
    {
        name: 'V8 named parameter otp',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            components: [
                {
                    type: 'body',
                    parameters: [
                        { type: 'text', text: code, parameter_name: 'otp' },
                    ],
                },
            ],
        },
    },
    {
        name: 'V9 Meta body+button + named',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            components: [
                {
                    type: 'body',
                    parameters: [{ type: 'text', text: code, parameter_name: '1' }],
                },
                {
                    type: 'button',
                    sub_type: 'url',
                    index: '0',
                    parameters: [{ type: 'text', text: code }],
                },
            ],
        },
    },
    {
        name: 'V10 no components no params',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
        },
    },
    {
        name: 'V11 variables array',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            variables: [code],
        },
    },
    {
        name: 'V12 params as CSV string',
        body: {
            phone,
            template_name: template,
            template_language: 'ar',
            parameters: code,
        },
    },
];

for (const v of variants) {
    const r = await apiPost('sendtemplatemessage', v.body);
    const failed =
        r.text.includes('132000') ||
        r.text.toLowerCase().includes('error') ||
        r.json?.status === 'error' ||
        r.json?.success === false;
    console.log(`\n[${v.name}] http=${r.http} status=${r.json?.status} id=${r.json?.message_id} wamid=${r.json?.message_wamid}`);
    if (failed || r.json?.status !== 'success') {
        console.log('RESP', r.text.slice(0, 500));
    }
    // small delay so Widers logs are separable
    await new Promise((r) => setTimeout(r, 1500));
}

console.log('\n=== DONE — check Widers سجلات الإرسال for which message_ids are NOT فشل ===');
console.log('Look for message ids above around now. Code used:', code);
