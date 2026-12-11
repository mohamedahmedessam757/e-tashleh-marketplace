-- 2026 Phone verification (idempotent, safe to re-run).
--
-- 1) Adds users.phone_verified_at: set only when the account holder proved control of the CURRENT
--    phone number with a successfully verified WhatsApp OTP.
-- 2) Backfills it from OTP history (registration / login / recovery / contact change / phone
--    verification). Matching is on the full digits of the number (never a last-N suffix, which
--    could collide across GCC countries). Accounts with no such proof stay NULL and get the
--    "verify your phone" banner.
--
-- Dry run (before the UPDATE):
--   SELECT u.id, u.role, u.phone, max(o.verified_at) AS proven_at
--   FROM users u
--   JOIN otp_challenges o
--     ON regexp_replace(o.phone, '\D', '', 'g') = regexp_replace(u.phone, '\D', '', 'g')
--    AND o.channel = 'whatsapp'
--    AND o.verified_at IS NOT NULL
--    AND o.purpose IN ('REGISTER', 'LOGIN', 'RECOVERY_PROOF', 'RECOVERY_NEW_CONTACT', 'PROFILE_CHANGE', 'PHONE_VERIFY', 'CONTACT_CHANGE_PROOF')
--   WHERE u.role IN ('CUSTOMER', 'VENDOR') AND u.phone IS NOT NULL AND u.phone_verified_at IS NULL
--   GROUP BY u.id, u.role, u.phone;

ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;

UPDATE users u
SET phone_verified_at = p.proven_at
FROM (
    SELECT u2.id, max(o.verified_at) AS proven_at
    FROM users u2
    JOIN otp_challenges o
      ON regexp_replace(o.phone, '\D', '', 'g') = regexp_replace(u2.phone, '\D', '', 'g')
     AND o.channel = 'whatsapp'
     AND o.verified_at IS NOT NULL
     AND o.purpose IN ('REGISTER', 'LOGIN', 'RECOVERY_PROOF', 'RECOVERY_NEW_CONTACT', 'PROFILE_CHANGE', 'PHONE_VERIFY', 'CONTACT_CHANGE_PROOF')
    WHERE u2.role IN ('CUSTOMER', 'VENDOR')
      AND u2.phone IS NOT NULL
      AND u2.phone_verified_at IS NULL
    GROUP BY u2.id
) p
WHERE u.id = p.id
  AND u.phone_verified_at IS NULL;
