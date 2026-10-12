#!/usr/bin/env node
/** Discover any logs/status endpoints on Widers wpbox (0 template sends). */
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

const endpoints = [
  ['GET', 'getTemplates'],
  ['GET', 'getContacts'],
  ['GET', 'getCampaigns'],
  ['GET', 'getGroups'],
  ['GET', 'getLogs'],
  ['GET', 'logs'],
  ['GET', 'getMessages'],
  ['GET', 'messages'],
  ['GET', 'getMessageLogs'],
  ['GET', 'sendlogs'],
  ['POST', 'getLogs'],
  ['POST', 'logs'],
  ['POST', 'getMessages'],
];

for (const [method, ep] of endpoints) {
  try {
    const url =
      method === 'GET'
        ? `${api}/${ep}?token=${encodeURIComponent(token)}&phone=${encodeURIComponent(phone || '')}`
        : `${api}/${ep}`;
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: method === 'POST' ? JSON.stringify({ token, phone }) : undefined,
    });
    const text = await res.text();
    const short = text.slice(0, 180).replace(/\s+/g, ' ');
    if (res.status !== 404) {
      console.log(`${method} ${ep} → ${res.status} | ${short}`);
    }
  } catch (e) {
    console.log(`${method} ${ep} → ERR ${e.message}`);
  }
}
