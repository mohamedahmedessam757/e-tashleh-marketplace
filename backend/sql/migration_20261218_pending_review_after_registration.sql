-- New merchant registration already uploads documents, but stores were saved as PENDING_DOCUMENTS.
-- The admin "New / Pending approval" list only shows PENDING_REVIEW.
-- Move unapproved stores that already have uploaded documents into review.
-- Leave stores with no uploaded documents as PENDING_DOCUMENTS.

UPDATE stores
SET
  status = 'PENDING_REVIEW',
  updated_at = NOW()
WHERE status = 'PENDING_DOCUMENTS'
  AND admin_approved_at IS NULL
  AND EXISTS (
    SELECT 1
    FROM store_documents d
    WHERE d.store_id = stores.id
      AND d.file_url IS NOT NULL
      AND btrim(d.file_url) <> ''
  );
