#!/usr/bin/env node
/** 1 send using EXACT rebuilt Nest dist payload (auth-copy-code-v4). */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { buildAuthOtpComponents, AUTH_OTP_PAYLOAD_VERSION } = require('../dist/src/widers/widers-template-components.util.js');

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
const code = '572841';

const components = buildAuthOtpComponents(code);
console.log('version', AUTH_OTP_PAYLOAD_VERSION);
console.log('components', JSON.stringify(components));

const res = await fetch(`${api}/sendtemplatemessage`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    token,
    phone,
    template_name: 'auth_otp_customer_ar_v2',
    template_language: 'ar',
    components,
  }),
});
const j = await res.json();
const ok = typeof j.message_wamid === 'string' && j.message_wamid.startsWith('wamid');
console.log(ok ? '✅ Nest dist payload SUCCESS' : '❌ FAIL', j.message_id, j.message_wamid);
process.exit(ok ? 0 : 1);
