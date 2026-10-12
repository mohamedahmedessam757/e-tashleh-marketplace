# Key rotation checklist (manual)

If this repository was ever shared or pushed with secrets, rotate these in Supabase/Stripe dashboards and update `backend/.env` and `Frontend/.env`:

1. `SUPABASE_SERVICE_ROLE_KEY`
2. Database password (`DATABASE_URL` / `DIRECT_URL`)
3. `JWT_SECRET` and `JWT_REFRESH_SECRET` (invalidates all sessions)
4. Stripe secret + webhook signing secret
5. `OPENROUTER_API_KEY`
6. `WIDERS_API_TOKEN` — regenerate in Widers Dashboard → API; update `WIDERS_WEBHOOK_SECRET` and Widers sender URL `?token=`

After rotation, revoke the old Supabase service role JWT (Dashboard → Settings → API).

Removed from repo: `backend/prisma/check_data.js`, `add_column.js`, `query_*.js` (contained hardcoded service role keys).
