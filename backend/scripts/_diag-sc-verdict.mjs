import 'dotenv/config';
import pg from 'pg';

const CASE_ID = '13277211-227e-4968-aede-27d10b36f49d';
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  const r = await pool.query(
    `SELECT id, status, fault_party, final_refund_decision, shipping_payee,
            shipping_payment_status, shipping_company_liability::text,
            shipping_roundtrip::text, shipping_refund::text, verdict_locked,
            verdict_issued_at, refund_execution_status, order_id, order_part_id,
            offer_id, gateway_fee_amount::text, refund_fee_amount::text,
            final_customer_refund_amount::text
     FROM returns WHERE id = $1`,
    [CASE_ID],
  );
  console.log('RETURN', JSON.stringify(r.rows[0], null, 2));

  const obl = await pool.query(
    `SELECT id, amount_original::text, amount_remaining::text, status,
            shipping_amount::text, stripe_fees_amount::text, refund_amount::text
     FROM shipping_company_obligations WHERE case_id = $1`,
    [CASE_ID],
  );
  console.log('OBL', JSON.stringify(obl.rows, null, 2));

  const wtx = await pool.query(
    `SELECT type, transaction_type, role, amount::text, description, created_at
     FROM wallet_transactions
     WHERE metadata->>'caseId' = $1
     ORDER BY created_at DESC LIMIT 15`,
    [CASE_ID],
  );
  console.log('WTX', JSON.stringify(wtx.rows, null, 2));

  const inv = await pool.query(
    `SELECT invoice_number, invoice_type, shipping_batch_key, total::text, part_name_snapshot
     FROM invoices WHERE shipping_batch_key LIKE $1`,
    [`RETURNS_FEE:${CASE_ID}%`],
  );
  console.log('INV', JSON.stringify(inv.rows, null, 2));

  const offerId = r.rows[0]?.offer_id;
  if (offerId) {
    const o = await pool.query(
      `SELECT id, fulfillment_status, resolution_locked, status FROM offers WHERE id = $1`,
      [offerId],
    );
    console.log('OFFER', JSON.stringify(o.rows[0], null, 2));
  }

  const pw = await pool.query(
    `SELECT shipping_company_liability_balance::text FROM platform_wallet LIMIT 1`,
  );
  console.log('PLATFORM_WALLET_LIABILITY', pw.rows[0]);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => pool.end());
