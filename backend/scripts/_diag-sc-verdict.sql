SELECT id, status, fault_party, final_refund_decision, shipping_payee, shipping_payment_status,
       shipping_company_liability, shipping_roundtrip, verdict_locked, verdict_issued_at,
       refund_execution_status, order_id, order_part_id
FROM returns
WHERE id = '13277211-227e-4968-aede-27d10b36f49d';

SELECT id, case_id, amount_original, amount_remaining, status, shipping_amount, stripe_fees_amount, refund_amount
FROM shipping_company_obligations
WHERE case_id = '13277211-227e-4968-aede-27d10b36f49d';

SELECT id, role, type, transaction_type, amount, description, created_at
FROM wallet_transactions
WHERE metadata::text ILIKE '%13277211-227e-4968-aede-27d10b36f49d%'
ORDER BY created_at DESC
LIMIT 20;

SELECT invoice_number, invoice_type, shipping_batch_key, total, part_name_snapshot, status
FROM invoices
WHERE shipping_batch_key LIKE 'RETURNS_FEE:13277211%'
   OR shipping_batch_key LIKE 'SCO-SETTLE%'
ORDER BY issued_at DESC
LIMIT 20;
