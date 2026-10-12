/**
 * Optional one-time backfill: copy LICENSE expiry from active contract JSON
 * into stores.license_expiry and store_documents.expires_at when missing.
 *
 * Dry-run by default. Pass --apply to write.
 *
 * Usage:
 *   node backend/scripts/backfill-license-expiry.mjs
 *   node backend/scripts/backfill-license-expiry.mjs --apply
 *
 * Requires DATABASE_URL in backend/.env — do NOT run blindly on production.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apply = process.argv.includes('--apply');
const env = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
const get = (k) => {
  const m = env.match(new RegExp(`^${k}=(.*)$`, 'm'));
  return m?.[1]?.replace(/^["']|["']$/g, '').trim();
};
const databaseUrl = get('DATABASE_URL');
if (!databaseUrl) {
  console.error('DATABASE_URL missing');
  process.exit(1);
}

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();

const rows = await client.query(`
  SELECT s.id AS store_id,
         ca.second_party_data->>'licenseExpiry' AS license_expiry
  FROM stores s
  JOIN LATERAL (
    SELECT second_party_data
    FROM contract_acceptances
    WHERE store_id = s.id AND status = 'ACTIVE'
    ORDER BY accepted_at DESC NULLS LAST
    LIMIT 1
  ) ca ON true
  WHERE ca.second_party_data->>'licenseExpiry' IS NOT NULL
    AND ca.second_party_data->>'licenseExpiry' <> ''
`);

console.log(`Candidates: ${rows.rowCount}. Mode: ${apply ? 'APPLY' : 'DRY-RUN'}`);

for (const row of rows.rows) {
  const expiry = row.license_expiry;
  console.log(`store=${row.store_id} licenseExpiry=${expiry}`);
  if (!apply) continue;
  await client.query(
    `UPDATE stores SET license_expiry = $1::date WHERE id = $2 AND license_expiry IS NULL`,
    [expiry, row.store_id],
  );
  await client.query(
    `UPDATE store_documents
     SET expires_at = $1::date
     WHERE store_id = $2 AND doc_type = 'LICENSE' AND expires_at IS NULL`,
    [expiry, row.store_id],
  );
}

await client.end();
console.log('Done.');
