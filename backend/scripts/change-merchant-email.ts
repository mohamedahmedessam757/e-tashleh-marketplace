/**
 * Admin script: change a merchant's login/contact email in BOTH places:
 *   1. Supabase Auth (auth.users.email)  — login source of truth
 *   2. Prisma `user` table               — what the admin/merchant UI displays
 * and write an audit-log entry.
 *
 * Safe by default: runs as a DRY-RUN unless --apply is passed.
 *
 * Usage (from backend/):
 *   npx tsx scripts/change-merchant-email.ts --old=<current@email> --new=<new@email>
 *   npx tsx scripts/change-merchant-email.ts --old=<current@email> --new=<new@email> --apply
 *
 * Requires in .env: DATABASE_URL, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { createClient } from '@supabase/supabase-js';
import { ActorType, PrismaClient } from '../src/prisma/client';
import { createDatabasePool } from '../src/prisma/pg-pool';

const MERCHANT_ROLES = ['VENDOR', 'MERCHANT'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length).trim() : undefined;
}

function fail(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const rawOld = readArg('old');
  const rawNew = readArg('new');

  if (!rawOld || !rawNew) fail('Both --old and --new are required.');

  const oldEmail = rawOld.toLowerCase();
  const newEmail = rawNew.toLowerCase();

  if (!EMAIL_RE.test(oldEmail)) fail(`Invalid --old email: ${oldEmail}`);
  if (!EMAIL_RE.test(newEmail)) fail(`Invalid --new email: ${newEmail}`);
  if (oldEmail === newEmail) fail('New email must differ from the current email.');

  const supabaseUrl = process.env.SUPABASE_URL || '';
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!supabaseUrl || !supabaseKey) fail('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing.');

  const pool = createDatabasePool();
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool), log: ['error'] });
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    // 1. Locate the merchant by current email (case-insensitive)
    const user = await prisma.user.findFirst({
      where: { email: { equals: oldEmail, mode: 'insensitive' } },
    });
    if (!user) fail(`No user found with email ${oldEmail}`);
    if (!MERCHANT_ROLES.includes(user.role)) {
      fail(`User ${user.id} has role ${user.role}; only merchants are allowed.`);
    }

    // 2. New email must not be taken by anyone else
    const taken = await prisma.user.findFirst({
      where: { email: { equals: newEmail, mode: 'insensitive' }, NOT: { id: user.id } },
      select: { id: true },
    });
    if (taken) fail(`New email ${newEmail} is already used by user ${taken.id}`);

    // 3. Confirm the Supabase Auth account exists and matches
    const { data: authData, error: authGetErr } = await supabase.auth.admin.getUserById(user.id);
    if (authGetErr || !authData?.user) {
      fail(`Supabase Auth user not found for id ${user.id}: ${authGetErr?.message ?? 'unknown'}`);
    }
    const authEmail = (authData.user.email ?? '').toLowerCase();
    if (authEmail !== oldEmail) {
      fail(`Supabase Auth email (${authEmail}) does not match DB email (${oldEmail}). Aborting.`);
    }

    console.log('--- Plan ---');
    console.log(`User id   : ${user.id}`);
    console.log(`Name      : ${user.name ?? '-'}`);
    console.log(`Role      : ${user.role}`);
    console.log(`Old email : ${oldEmail}`);
    console.log(`New email : ${newEmail}`);
    console.log(`Mode      : ${apply ? 'APPLY' : 'DRY-RUN (no changes)'}`);

    if (!apply) {
      console.log('\nDry-run complete. Re-run with --apply to execute.');
      return;
    }

    // 4. Update Supabase Auth first (login source of truth)
    const { error: authUpdErr } = await supabase.auth.admin.updateUserById(user.id, {
      email: newEmail,
    });
    if (authUpdErr) fail(`Supabase Auth update failed: ${authUpdErr.message}`);

    // 5. Update Prisma user table; roll back Supabase on failure
    try {
      await prisma.user.update({
        where: { id: user.id },
        data: { email: newEmail },
      });
    } catch (dbErr) {
      const { error: rbErr } = await supabase.auth.admin.updateUserById(user.id, {
        email: oldEmail,
      });
      console.error(
        rbErr
          ? `DB update failed AND Supabase rollback failed (${rbErr.message}). Fix manually: auth email must be ${oldEmail}.`
          : 'DB update failed; Supabase Auth was rolled back to the old email.',
      );
      throw dbErr;
    }

    // 6. Audit trail
    await prisma.auditLog.create({
      data: {
        action: 'ADMIN_MERCHANT_EMAIL_CHANGED',
        entity: 'User',
        actorType: ActorType.ADMIN,
        actorId: null,
        reason: 'Admin-initiated merchant email change (change-merchant-email script)',
        previousState: oldEmail,
        newState: newEmail,
        metadata: { userId: user.id, oldEmail, newEmail },
      },
    });

    console.log(`\n✔ Email changed for ${user.id}: ${oldEmail} -> ${newEmail}`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
