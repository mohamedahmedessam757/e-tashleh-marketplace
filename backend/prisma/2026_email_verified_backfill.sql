-- 2026 Email verification backfill (idempotent, safe to re-run).
--
-- Marks CUSTOMER / VENDOR accounts as email-verified when they already proved control of the
-- email currently on file through a successfully verified EMAIL OTP challenge
-- (registration, login or recovery proof). Accounts without such proof are left NULL and will
-- see the "verify your email" banner.
--
-- Dry run:
--   SELECT u.id, u.role, u.email, max(o.verified_at) AS proven_at
--   FROM users u
--   JOIN otp_challenges o
--     ON lower(o.email) = lower(u.email)
--    AND o.channel = 'email'
--    AND o.verified_at IS NOT NULL
--    AND o.purpose IN ('REGISTER', 'LOGIN', 'RECOVERY_PROOF', 'RECOVERY_NEW_CONTACT', 'PROFILE_CHANGE', 'EMAIL_VERIFY')
--   WHERE u.role IN ('CUSTOMER', 'VENDOR') AND u.email_verified_at IS NULL
--   GROUP BY u.id, u.role, u.email;

UPDATE users u
SET email_verified_at = p.proven_at
FROM (
    SELECT u2.id, max(o.verified_at) AS proven_at
    FROM users u2
    JOIN otp_challenges o
      ON lower(o.email) = lower(u2.email)
     AND o.channel = 'email'
     AND o.verified_at IS NOT NULL
     AND o.purpose IN ('REGISTER', 'LOGIN', 'RECOVERY_PROOF', 'RECOVERY_NEW_CONTACT', 'PROFILE_CHANGE', 'EMAIL_VERIFY')
    WHERE u2.role IN ('CUSTOMER', 'VENDOR')
      AND u2.email_verified_at IS NULL
    GROUP BY u2.id
) p
WHERE u.id = p.id
  AND u.email_verified_at IS NULL;
