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

for (const t of arr) {
    const name = t.name || t.template_name;
    let comps = t.components;
    if (typeof comps === 'string') {
        try {
            comps = JSON.parse(comps);
        } catch {
            comps = [];
        }
    }
    const body = (comps || []).find((c) => String(c.type).toUpperCase() === 'BODY');
    const bodyVars = (body?.text || '').match(/\{\{\d+\}\}/g) || [];
    const buttons = (comps || []).find((c) => String(c.type).toUpperCase() === 'BUTTONS');
    const btnVars = JSON.stringify(buttons || '').match(/\{\{\d+\}\}/g) || [];
    console.log(
        `${name} | cat=${t.category} | bodyVars=${bodyVars.length} ${bodyVars.join(',')} | btnVars=${btnVars.length} ${btnVars.join(',')}`,
    );
}
