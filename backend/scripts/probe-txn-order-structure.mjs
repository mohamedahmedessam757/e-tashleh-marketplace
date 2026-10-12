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
const base = (get('WIDERS_API_BASE_URL') || 'https://apps.widers.net').replace(/\/$/, '');
const api = base.endsWith('/api/wpbox') ? base : `${base}/api/wpbox`;
const res = await fetch(`${api}/getTemplates?token=${encodeURIComponent(token)}`);
const j = await res.json();
const arr = Array.isArray(j) ? j : j.data || j.templates || [];
const t = arr.find((x) => (x.name || x.template_name) === 'txn_order_customer_ar_v2');
const comps = JSON.parse(t.components);
console.log(JSON.stringify(comps, null, 2));
