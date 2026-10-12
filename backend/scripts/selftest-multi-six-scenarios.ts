/**
 * SELF-TEST (agent/dev): drive ORD-TEST-MULTI-SCENARIO-6 through real Nest
 * services and report whether multi-item isolation holds for the 6 scenarios:
 *
 *  1. مكينه      — 2x matching reject → cancel this offer only
 * 2. صدام       — leave unprepared → delayed prep grace expire → cancel late offer only
 *  3. دبله صدام  — warranty_claim return after delivery
 *  4. جسر        — shipping_error return after delivery
 *  5. شمعات      — return then merchant REJECT
 *  6. اصطمباط    — dispute/return after 24h must FAIL
 *
 * Usage (from backend/):
 *   # Ensure dist is built (npm run build) then:
 *   $env:ALLOW_MOCK_PAYMENTS='true'
 *   npx tsx scripts/selftest-multi-six-scenarios.ts
 *
 * Safe to re-run: re-seeds via seed-multi-six-scenarios.ts first.
 */
import * as path from 'path';
import { addAlias } from 'module-alias';
addAlias('@prisma/client', path.join(__dirname, '..', 'src', 'prisma', 'client'));
addAlias(
  '@prisma/client/runtime',
  path.join(__dirname, '..', 'node_modules', '@prisma', 'client', 'runtime'),
);

import 'reflect-metadata';
import 'dotenv/config';
import { execSync } from 'node:child_process';
import { NestFactory } from '@nestjs/core';
import { OfferFulfillmentStatus, OrderStatus } from '../src/prisma/client';
// Use compiled AppModule so Nest decorator metadata is available (tsx strips it).
import { AppModule } from '../dist/src/app.module';
import { PrismaService } from '../dist/src/prisma/prisma.service';
import { OrdersService } from '../dist/src/orders/orders.service';
import { PaymentsService } from '../dist/src/payments/payments.service';
import { OfferFulfillmentService } from '../dist/src/orders/offer-fulfillment.service';
import { ReturnsService } from '../dist/src/returns/returns.service';

const ORDER_NUMBER = 'ORD-TEST-MULTI-SCENARIO-6';
const CUSTOMER_EMAIL = 'shreenhamedaladwy@gmail.com';
const VENDOR_EMAIL = 'mohanedahmedessam@gmail.com';
const CUSTOMER_ID_FALLBACK = '2d1d3bda-1fca-4572-be95-41221a3c1141';
const VENDOR_ID_FALLBACK = '5f0ea599-c4d0-44e0-8986-9f5555fdaade';

const MEDIA_IMG =
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.5117265946420609.PNG';
const MEDIA_VIDEO =
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG';

type StepResult = { step: string; ok: boolean; detail?: string; error?: string };
type SnapshotOffer = {
  partName: string;
  offerId: string;
  status: string;
  fulfillmentStatus: string;
  deliveredAt: string | null;
};

const steps: StepResult[] = [];
const findings: string[] = [];
const bugs: string[] = [];

function log(msg: string) {
  console.log(msg);
}

function record(step: string, ok: boolean, detail?: string, error?: string) {
  steps.push({ step, ok, detail, error });
  log(`${ok ? '✅' : '❌'} ${step}${detail ? ` — ${detail}` : ''}${error ? ` :: ${error}` : ''}`);
}

async function snapshot(prisma: PrismaService) {
  const order = await prisma.order.findFirst({
    where: { orderNumber: ORDER_NUMBER },
    include: {
      parts: {
        orderBy: { createdAt: 'asc' },
        include: {
          offers: {
            where: { status: { in: ['accepted', 'cancelled', 'pending'] } },
            select: {
              id: true,
              status: true,
              fulfillmentStatus: true,
              deliveredAt: true,
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      },
    },
  });
  if (!order) throw new Error('Order missing during snapshot');
  return {
    orderId: order.id,
    orderStatus: order.status,
    offers: order.parts.map((p) => {
      const o =
        p.offers.find((x) => x.status === 'accepted') ||
        p.offers.find((x) => x.fulfillmentStatus === 'CANCELLED') ||
        p.offers[0];
      return {
        partName: p.name,
        offerId: o?.id || '-',
        status: o?.status || 'none',
        fulfillmentStatus: o?.fulfillmentStatus || 'none',
        deliveredAt: o?.deliveredAt?.toISOString() ?? null,
      } satisfies SnapshotOffer;
    }),
  };
}

function printSnapshot(label: string, snap: Awaited<ReturnType<typeof snapshot>>) {
  log(`\n── SNAPSHOT: ${label} | order=${snap.orderStatus}`);
  for (const o of snap.offers) {
    log(
      `   • ${o.partName.padEnd(14)} fulfill=${String(o.fulfillmentStatus).padEnd(22)} offer=${o.status}`,
    );
  }
}

function reseed(): void {
  log('\n=== RESEED ===');
  execSync('npx tsx scripts/seed-multi-six-scenarios.ts --selection-hours=72', {
    cwd: process.cwd(),
    env: process.env,
    stdio: 'inherit',
    shell: process.platform === 'win32' ? 'cmd.exe' : '/bin/sh',
  });
}

function tomorrowHandover() {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return { handoverDate: `${yyyy}-${mm}-${dd}`, handoverTime: '14:00' };
}

async function main() {
  process.env.ALLOW_MOCK_PAYMENTS = 'true';
  process.env.SELFTEST_BYPASS_RATE_LIMIT = 'true';
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run self-test in production');
  }

  log(`\n🧪 SELFTEST multi-six @ ${new Date().toISOString()}`);
  reseed();

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  const prisma = app.get(PrismaService);
  const orders = app.get(OrdersService);
  const payments = app.get(PaymentsService);
  const fulfillment = app.get(OfferFulfillmentService);
  const returns = app.get(ReturnsService);

  try {
    const customer =
      (await prisma.user.findFirst({
        where: { email: { equals: CUSTOMER_EMAIL, mode: 'insensitive' } },
      })) || (await prisma.user.findUnique({ where: { id: CUSTOMER_ID_FALLBACK } }));
    const vendor =
      (await prisma.user.findFirst({
        where: { email: { equals: VENDOR_EMAIL, mode: 'insensitive' } },
      })) || (await prisma.user.findUnique({ where: { id: VENDOR_ID_FALLBACK } }));
    if (!customer) throw new Error(`Customer missing: ${CUSTOMER_EMAIL}`);
    if (!vendor) throw new Error(`Vendor missing: ${VENDOR_EMAIL}`);

    const store = await prisma.store.findFirst({ where: { ownerId: vendor.id } });
    if (!store) throw new Error('Vendor store not found');

    const admin =
      (await prisma.user.findFirst({
        where: { role: { in: ['SUPER_ADMIN', 'ADMIN'] } },
        orderBy: { createdAt: 'asc' },
      })) || null;
    if (!admin) throw new Error('No ADMIN/SUPER_ADMIN user found');

    const CUSTOMER_ID = customer.id;
    const ADMIN_ID = admin.id;

    const order = await prisma.order.findFirst({
      where: { orderNumber: ORDER_NUMBER },
      include: {
        parts: {
          orderBy: { createdAt: 'asc' },
          include: { offers: { where: { status: 'pending' } } },
        },
      },
    });
    if (!order) throw new Error('Seeded order not found');
    if (order.parts.length !== 6) throw new Error(`Expected 6 parts, got ${order.parts.length}`);

    const byName = (name: string) => {
      const part = order.parts.find((p) => p.name === name);
      if (!part) throw new Error(`Part not found: ${name}`);
      const offer = part.offers[0];
      if (!offer) throw new Error(`Offer missing for part: ${name}`);
      return { part, offer };
    };

    const engine = byName('مكينه');
    const bumper = byName('صدام');
    const bumperDouble = byName('دبله صدام');
    const bridge = byName('جسر');
    const plugs = byName('شمعات');
    const steering = byName('اصطمباط');
    const allRows = [engine, bumper, bumperDouble, bridge, plugs, steering];

    // ─── A: accept + pay ───
    log('\n=== PHASE A: accept + pay ===');
    for (const row of allRows) {
      try {
        await orders.acceptOfferForPart(order.id, row.part.id, row.offer.id, CUSTOMER_ID);
        record(`accept:${row.part.name}`, true);
      } catch (e: any) {
        record(`accept:${row.part.name}`, false, undefined, e?.message || String(e));
      }
    }

    let snap = await snapshot(prisma);
    printSnapshot('after accept', snap);
    if (snap.orderStatus !== 'AWAITING_PAYMENT') {
      bugs.push(`After accept-all, order=${snap.orderStatus} (expected AWAITING_PAYMENT)`);
    } else {
      findings.push('Accept-all moved multi order to AWAITING_PAYMENT');
    }

    for (const row of allRows) {
      try {
        await payments.processPayment(CUSTOMER_ID, {
          orderId: order.id,
          offerId: row.offer.id,
          card: {
            number: '4242424242424242',
            expiry: '12/30',
            cvv: '123',
            holder: 'SELFTEST',
          },
        });
        record(`pay:${row.part.name}`, true);
      } catch (e: any) {
        record(`pay:${row.part.name}`, false, undefined, e?.message || String(e));
      }
    }

    snap = await snapshot(prisma);
    printSnapshot('after pay', snap);
    const prepCount = snap.offers.filter((o) => o.fulfillmentStatus === 'IN_PREPARATION').length;
    if (prepCount === 6) {
      findings.push(`Payment OK: all 6 IN_PREPARATION, order=${snap.orderStatus}`);
    } else {
      bugs.push(`After pay: order=${snap.orderStatus}, IN_PREPARATION=${prepCount}/6`);
    }

    // ─── B: مكينه matching cancel (2 rejects) — صدام left unprepared ───
    log('\n=== PHASE B: مكينه matching isolation (صدام stays unprepared) ===');
    const toPrepare = [engine, bumperDouble, bridge, plugs, steering]; // NOT bumper
    for (const row of toPrepare) {
      try {
        await fulfillment.markOfferPrepared(order.id, row.offer.id, store.id);
        record(`prepare:${row.part.name}`, true);
      } catch (e: any) {
        record(`prepare:${row.part.name}`, false, undefined, e?.message || String(e));
      }
    }
    snap = await snapshot(prisma);
    printSnapshot('after prepare (bumper still IN_PREPARATION)', snap);
    const bumperStillPrep = snap.offers.find((o) => o.partName === 'صدام');
    if (bumperStillPrep?.fulfillmentStatus === 'IN_PREPARATION') {
      findings.push('صدام left IN_PREPARATION while siblings prepared (isolated prep)');
    } else {
      bugs.push(`صدام expected IN_PREPARATION, got ${bumperStillPrep?.fulfillmentStatus}`);
    }

    const handover = tomorrowHandover();
    const verPayload = {
      images: [MEDIA_IMG],
      videoUrl: MEDIA_VIDEO,
      description: 'selftest verification',
      recipientName: 'Self Test Officer',
      recipientSignature: MEDIA_IMG,
      signatureType: 'DRAWN',
      ...handover,
    };

    try {
      await fulfillment.submitOfferVerification(order.id, engine.offer.id, store.id, verPayload);
      record('verify-submit:مكينه', true);
    } catch (e: any) {
      record('verify-submit:مكينه', false, undefined, e?.message || String(e));
    }

    try {
      await orders.adminReviewVerification(order.id, ADMIN_ID, {
        offerId: engine.offer.id,
        action: 'REJECT',
        rejectionReason: 'SELFTEST: first reject engine',
      });
      record('reject1:مكينه', true);
    } catch (e: any) {
      record('reject1:مكينه', false, undefined, e?.message || String(e));
    }

    const engDoc = await prisma.verificationDocument.findFirst({
      where: { orderId: order.id, offerId: engine.offer.id, adminStatus: 'REJECTED' },
      orderBy: { createdAt: 'desc' },
    });
    try {
      await orders.submitCorrectionVerification(order.id, store.id, {
        ...verPayload,
        offerId: engine.offer.id,
        originalDocumentId: engDoc?.id,
        description: 'SELFTEST engine rematch before 2nd reject',
      });
      record('correction-submit:مكينه', true);
    } catch (e: any) {
      record('correction-submit:مكينه', false, undefined, e?.message || String(e));
    }

    try {
      await orders.adminReviewVerification(order.id, ADMIN_ID, {
        offerId: engine.offer.id,
        action: 'REJECT',
        rejectionReason: 'SELFTEST: second reject engine — part-only cancel',
      });
      record('reject2:مكينه', true);
    } catch (e: any) {
      record('reject2:مكينه', false, undefined, e?.message || String(e));
    }

    snap = await snapshot(prisma);
    printSnapshot('after engine 2nd reject', snap);
    const engFinal = snap.offers.find((o) => o.partName === 'مكينه');
    const siblingsAliveAfterEngine = snap.offers
      .filter((o) => o.partName !== 'مكينه')
      .every((o) => o.fulfillmentStatus !== 'CANCELLED' && o.status !== 'cancelled');
    if (
      engFinal?.fulfillmentStatus === 'CANCELLED' &&
      siblingsAliveAfterEngine &&
      snap.orderStatus !== 'CANCELLED'
    ) {
      findings.push(
        `PASS S1: مكينه CANCELLED after 2 rejects; siblings alive; order=${snap.orderStatus}`,
      );
    } else if (snap.orderStatus === 'CANCELLED') {
      bugs.push('FAIL S1: whole ORDER cancelled after مكينه 2nd reject');
    } else {
      bugs.push(
        `S1 unexpected: engine=${engFinal?.fulfillmentStatus} order=${snap.orderStatus}`,
      );
    }

    // ─── C: صدام delayed prep cancel ───
    log('\n=== PHASE C: صدام delayed-prep cancel ===');
    const pastPrep = new Date(Date.now() - 72 * 60 * 60 * 1000);
    const pastGrace = new Date(Date.now() - 2 * 60 * 60 * 1000);
    try {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          preparationDeadlineAt: pastPrep,
          delayedPreparationDeadlineAt: pastGrace,
          // Move into delayed prep if still PREPARATION-like so enforceExpiredSla hits cancel branch
          status:
            snap.orderStatus === OrderStatus.PREPARATION ||
            snap.orderStatus === OrderStatus.PARTIALLY_PAID ||
            String(snap.orderStatus).includes('PREP')
              ? OrderStatus.DELAYED_PREPARATION
              : snap.orderStatus,
        },
      });
      record('force-deadlines:صدام path', true, `order→DELAYED_PREPARATION deadlines past`);
    } catch (e: any) {
      record('force-deadlines:صدام path', false, undefined, e?.message || String(e));
    }

    try {
      const result = await orders.enforceExpiredSla(order.id, {
        type: 'SYSTEM' as any,
        id: 'selftest-scheduler',
        name: 'Selftest SLA',
      });
      record(
        'enforceExpiredSla:صدام',
        true,
        `changed=${(result as any)?.changed} reason=${(result as any)?.reason || '-'}`,
      );
    } catch (e: any) {
      record('enforceExpiredSla:صدام', false, undefined, e?.message || String(e));
      bugs.push(`enforceExpiredSla failed: ${e?.message || e}`);
    }

    snap = await snapshot(prisma);
    printSnapshot('after delayed-prep cancel attempt', snap);
    const bumperFinal = snap.offers.find((o) => o.partName === 'صدام');
    const othersNotCancelledByBumper = snap.offers
      .filter((o) => o.partName !== 'صدام' && o.partName !== 'مكينه')
      .every((o) => o.fulfillmentStatus !== 'CANCELLED');
    if (bumperFinal?.fulfillmentStatus === 'CANCELLED' && othersNotCancelledByBumper) {
      findings.push(
        `PASS S2: صدام CANCELLED for late prep; other live parts untouched; order=${snap.orderStatus}`,
      );
    } else if (snap.orderStatus === 'CANCELLED') {
      bugs.push('FAIL S2: whole ORDER cancelled when صدام delayed-prep expired');
    } else {
      bugs.push(
        `S2 unexpected: صدام=${bumperFinal?.fulfillmentStatus} order=${snap.orderStatus} (may need DELAYED_PREPARATION path)`,
      );
    }

    // ─── D: verify+deliver remaining parts ───
    log('\n=== PHASE D: deliver remaining parts ===');
    const toDeliver = [bumperDouble, bridge, plugs, steering];
    for (const row of toDeliver) {
      const cur = (await snapshot(prisma)).offers.find((o) => o.partName === row.part.name);
      if (cur?.fulfillmentStatus === 'PREPARED') {
        try {
          await fulfillment.submitOfferVerification(order.id, row.offer.id, store.id, verPayload);
          await orders.adminReviewVerification(order.id, ADMIN_ID, {
            offerId: row.offer.id,
            action: 'APPROVE',
          });
          record(`verify-approve:${row.part.name}`, true);
        } catch (e: any) {
          record(`verify-approve:${row.part.name}`, false, undefined, e?.message || String(e));
        }
      }
    }

    const now = new Date();
    const within24h = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const past24h = new Date(now.getTime() - 30 * 60 * 60 * 1000);
    const warrantyEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

    for (const row of [bumperDouble, bridge, plugs]) {
      try {
        await prisma.offer.update({
          where: { id: row.offer.id },
          data: {
            fulfillmentStatus: OfferFulfillmentStatus.DELIVERED,
            deliveredAt: within24h,
            readyForShippingAt: within24h,
            ...(row.part.name === 'دبله صدام'
              ? {
                  hasWarranty: true,
                  warrantyDuration: '3months',
                  warrantyActiveAt: within24h,
                  warrantyEndAt: warrantyEnd,
                }
              : {}),
          },
        });
        record(`force-deliver:${row.part.name}`, true);
      } catch (e: any) {
        record(`force-deliver:${row.part.name}`, false, undefined, e?.message || String(e));
      }
    }

    try {
      await prisma.offer.update({
        where: { id: steering.offer.id },
        data: {
          fulfillmentStatus: OfferFulfillmentStatus.DELIVERED,
          deliveredAt: past24h,
          readyForShippingAt: past24h,
          completedAt: past24h,
        },
      });
      record('force-deliver:اصطمباط (>24h)', true);
    } catch (e: any) {
      record('force-deliver:اصطمباط', false, undefined, e?.message || String(e));
    }

    await fulfillment.recomputeOrderStatus(order.id);
    snap = await snapshot(prisma);
    printSnapshot('after force-deliver', snap);

    // ─── E: cases ───
    log('\n=== PHASE E: returns / disputes ===');

    // S3 warranty return
    try {
      await returns.requestReturn(
        CUSTOMER_ID,
        order.id,
        bumperDouble.part.id,
        'warranty_claim',
        'SELFTEST warranty return on دبله صدام',
        'used',
        [],
      );
      record('return:دبله صدام (warranty)', true);
      findings.push('S3: warranty_claim return opened on دبله صدام (part-scoped)');
    } catch (e: any) {
      record('return:دبله صدام', false, undefined, e?.message || String(e));
      bugs.push(`S3 warranty return failed: ${e?.message || e}`);
    }

    // S4 shipping error return
    try {
      await returns.requestReturn(
        CUSTOMER_ID,
        order.id,
        bridge.part.id,
        'shipping_error',
        'SELFTEST return due to shipping company error on جسر',
        'unused',
        [],
      );
      record('return:جسر (shipping_error)', true);
      findings.push('S4: shipping_error return opened on جسر (part-scoped)');
    } catch (e: any) {
      record('return:جسر', false, undefined, e?.message || String(e));
      bugs.push(`S4 shipping_error return failed: ${e?.message || e}`);
    }

    // S5 return then merchant reject
    try {
      const ret = await returns.requestReturn(
        CUSTOMER_ID,
        order.id,
        plugs.part.id,
        'defective',
        'SELFTEST return then merchant reject on شمعات',
        'unused',
        [],
      );
      record('return:شمعات', true);
      const returnId = (ret as any)?.id || (ret as any)?.returnRecord?.id || (ret as any)?.return?.id;
      if (!returnId) {
        // fetch latest return for this part
        const latest = await prisma.returnRequest.findFirst({
          where: { orderId: order.id, orderPartId: plugs.part.id },
          orderBy: { createdAt: 'desc' },
        });
        if (!latest) throw new Error('return created but id not found');
        await returns.respondToReturn(
          vendor.id,
          latest.id,
          'REJECT',
          'SELFTEST merchant rejects return on شمعات',
          [],
        );
      } else {
        await returns.respondToReturn(
          vendor.id,
          returnId,
          'REJECT',
          'SELFTEST merchant rejects return on شمعات',
          [],
        );
      }
      record('merchant-reject-return:شمعات', true);
      findings.push('S5: return opened then merchant REJECT on شمعات without cancelling order');
    } catch (e: any) {
      record('return/reject:شمعات', false, undefined, e?.message || String(e));
      bugs.push(`S5 return/reject شمعات failed: ${e?.message || e}`);
    }

    // S6 refuse after 24h
    let disputeBlocked = false;
    let returnBlocked = false;
    let disputeMsg = '';
    let returnMsg = '';
    try {
      await returns.escalateDispute(
        CUSTOMER_ID,
        order.id,
        steering.part.id,
        'damaged',
        'SELFTEST dispute AFTER 24h — should fail',
        'unused',
        [],
      );
      record('dispute:اصطمباط (>24h)', false, 'UNEXPECTED success — window should be closed');
      bugs.push('S6 FAIL: dispute accepted on اصطمباط after 24h window');
    } catch (e: any) {
      disputeMsg = e?.message || String(e);
      disputeBlocked = /24 hour|window|expired|انته/i.test(disputeMsg);
      record(
        disputeBlocked ? 'dispute:اصطمباط (>24h) blocked' : 'dispute:اصطمباط (>24h) blocked-wrong-reason',
        disputeBlocked,
        disputeMsg,
      );
      if (!disputeBlocked) bugs.push(`S6 dispute blocked for wrong reason: ${disputeMsg}`);
    }
    try {
      await returns.requestReturn(
        CUSTOMER_ID,
        order.id,
        steering.part.id,
        'defective',
        'SELFTEST return AFTER 24h — should fail',
        'unused',
        [],
      );
      record('return:اصطمباط (>24h)', false, 'UNEXPECTED success — window should be closed');
      bugs.push('S6 FAIL: return accepted on اصطمباط after 24h window');
    } catch (e: any) {
      returnMsg = e?.message || String(e);
      returnBlocked = /24 hour|window|expired|انته/i.test(returnMsg);
      record(
        returnBlocked ? 'return:اصطمباط (>24h) blocked' : 'return:اصطمباط (>24h) blocked-wrong-reason',
        returnBlocked,
        returnMsg,
      );
      if (!returnBlocked) bugs.push(`S6 return blocked for wrong reason: ${returnMsg}`);
    }
    if (disputeBlocked && returnBlocked) {
      findings.push('PASS S6: اصطمباط dispute+return correctly refused after 24h');
    } else if (disputeBlocked && !returnBlocked) {
      bugs.push('S6 partial: dispute blocked but return was not window-blocked');
    }

    // Soft-check: warranty auto-approve should have created a return waybill (S3)
    const s3Return = await prisma.returnRequest.findFirst({
      where: { orderId: order.id, orderPartId: bumperDouble.part.id },
      orderBy: { createdAt: 'desc' },
    });
    if (s3Return) {
      const wb = await prisma.shippingWaybill.findFirst({
        where: {
          orderId: order.id,
          partId: bumperDouble.part.id,
          waybillNumber: { startsWith: 'RTN-' },
        },
      });
      if (wb) {
        findings.push(`S3 waybill OK: ${wb.waybillNumber}`);
      } else {
        bugs.push('S3 anomaly: warranty auto-approve return opened but return waybill missing');
      }
    }

    const finalSnap = await snapshot(prisma);
    printSnapshot('FINAL', finalSnap);
    const returnsCount = await prisma.returnRequest.count({ where: { orderId: order.id } });
    const disputesCount = await prisma.dispute.count({ where: { orderId: order.id } });
    log(`\nCases: returns=${returnsCount} disputes=${disputesCount}`);

    if (finalSnap.orderStatus === 'CANCELLED') {
      bugs.push('FINAL: whole order CANCELLED — multi isolation likely broken');
    } else {
      findings.push(`FINAL order status=${finalSnap.orderStatus} (not fully cancelled)`);
    }

    // ─── Report ───
    log('\n════════════════════════════════════════════════════');
    log('SELFTEST REPORT');
    log('════════════════════════════════════════════════════');
    const okCount = steps.filter((s) => s.ok).length;
    const failCount = steps.filter((s) => !s.ok).length;
    log(`Steps: ${okCount} ok / ${failCount} failed / ${steps.length} total`);
    log('\nFindings:');
    for (const f of findings) log(`  • ${f}`);
    if (!findings.length) log('  (none)');
    log('\nBugs / anomalies:');
    for (const b of bugs) log(`  • ${b}`);
    if (!bugs.length) log('  • No hard product bugs detected in this harness run');
    log(`\nOrder left in DB: ${ORDER_NUMBER} id=${order.id} status=${finalSnap.orderStatus}`);
    log('Customer UI / Admin UI can inspect it now.\n');
    log('Manual seed only (no selftest):');
    log('  npx tsx scripts/seed-multi-six-scenarios.ts');
    log('');

    if (failCount > 0 || bugs.length > 0) process.exitCode = 2;
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('\nSELFTEST crashed:', err);
  process.exitCode = 1;
});
