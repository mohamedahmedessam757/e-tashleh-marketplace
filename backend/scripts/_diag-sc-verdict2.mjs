import 'dotenv/config';
import pg from 'pg';

const CASE_ID = '13277211-227e-4968-aede-27d10b36f49d';
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const r = await pool.query(
  `SELECT return_type, reason, status, fault_party, description, case_reference
   FROM returns WHERE id = $1`,
  [CASE_ID],
);
console.log(JSON.stringify(r.rows[0], null, 2));
await pool.end();
