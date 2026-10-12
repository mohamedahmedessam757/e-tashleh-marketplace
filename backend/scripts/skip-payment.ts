/**
 * Dev-only: skip Stripe for accepted unpaid offers and run REAL fulfillment
 * (escrow + wallets + invoices + order → PREPARATION / PARTIALLY_PAID).
 *
 * Requires in backend/.env:
 *   ALLOW_MOCK_PAYMENTS=true
 *   NODE_ENV must NOT be production
 *
 * Usage (from backend/):
 *   npx tsx scripts/skip-payment.ts --order=ORD-2807-00012
 *   npx tsx scripts/skip-payment.ts --offer=<uuid>
 *   npx tsx scripts/skip-payment.ts --all-awaiting
 *   npx tsx scripts/skip-payment.ts --list
 */
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { PaymentsService } from '../src/payments/payments.service';

type Args = {
  order?: string;
  offer?: string;
  allAwaiting: boolean;
  list: boolean;
};

function parseArgs(argv: string[]): Args {
  const out: Args = { allAwaiting: false, list: false };
  for (const a of argv) {
    if (a === '--all-awaiting') out.allAwaiting = true;
    if (a === '--list') out.list = true;
    if (a.startsWith('--order=')) out.order = a.slice('--order='.length).trim();
    if (a.startsWith('--offer=')) out.offer = a.slice('--offer='.length).trim();
  }
  return out;
}

async function listUnpaid(prisma: PrismaService) {
  const rows = await prisma.offer.findMany({
    where: {
      status: 'accepted',
      order: { status: { in: ['AWAITING_PAYMENT', 'PARTIALLY_PAID'] } },
      OR: [
        { payment: null },
        { payment: { status: { not: 'SUCCESS' } } },
      ],
    },
    include: {
      order: { select: { id: true, orderNumber: true, status: true, customerId: true } },
      store: { select: { name: true, storeCode: true } },
      orderPart: { select: { name: true } },
      payment: { select: { status: true, stripePaymentId: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  if (!rows.length) {
    console.log('No unpaid accepted offers in AWAITING_PAYMENT / PARTIALLY_PAID.');
    return;
  }

  console.log('\nUnpaid accepted offers:\n');
  for (const r of rows) {
    console.log(
      `• ${r.order.orderNumber} [${r.order.status}] offer=${r.id} part=${r.orderPart?.name || '-'} store=${r.store?.name} pay=${r.payment?.status || 'none'}`,
    );
  }
  console.log('');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  console.log(`\n💳 Skip-payment @ ${new Date().toISOString()}\n`);

  if (process.env.NODE_ENV === 'production') {
    console.error('❌ Refusing to run in NODE_ENV=production');
    process.exit(1);
  }

  if (process.env.ALLOW_MOCK_PAYMENTS !== 'true') {
    console.error('❌ Set ALLOW_MOCK_PAYMENTS=true in backend/.env (local only), then retry.');
    process.exit(1);
  }

  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  const prisma = app.get(PrismaService);
  const payments = app.get(PaymentsService);

  try {
    if (args.list || (!args.order && !args.offer && !args.allAwaiting)) {
      await listUnpaid(prisma);
      if (!args.list && !args.order && !args.offer && !args.allAwaiting) {
        console.log('Tip: pass --order=ORD-... | --offer=uuid | --all-awaiting');
      }
      return;
    }

    let offerIds: string[] = [];

    if (args.offer) {
      offerIds = [args.offer];
    } else if (args.order) {
      const order = await prisma.order.findFirst({
        where: {
          OR: [{ orderNumber: args.order }, { id: args.order }],
        },
        include: {
          offers: {
            where: { status: 'accepted' },
            include: { payment: true },
          },
        },
      });
      if (!order) throw new Error(`Order not found: ${args.order}`);
      offerIds = order.offers
        .filter((o) => !o.payment || o.payment.status !== 'SUCCESS')
        .map((o) => o.id);
      if (!offerIds.length) {
        console.log(`Nothing to pay on ${order.orderNumber} (all accepted offers already SUCCESS).`);
        return;
      }
      console.log(`Order ${order.orderNumber} status=${order.status} → fulfilling ${offerIds.length} offer(s)`);
    } else if (args.allAwaiting) {
      const rows = await prisma.offer.findMany({
        where: {
          status: 'accepted',
          order: { status: { in: ['AWAITING_PAYMENT', 'PARTIALLY_PAID'] } },
          OR: [
            { payment: null },
            { payment: { status: { not: 'SUCCESS' } } },
          ],
        },
        select: { id: true },
      });
      offerIds = rows.map((r) => r.id);
      console.log(`Fulfilling ${offerIds.length} unpaid accepted offer(s)...`);
    }

    for (const offerId of offerIds) {
      try {
        const offer = await prisma.offer.findUnique({
          where: { id: offerId },
          select: { id: true, orderId: true, order: { select: { customerId: true } } },
        });
        if (!offer?.orderId || !offer.order?.customerId) {
          throw new Error(`Offer ${offerId} missing order/customer`);
        }
        await payments.processPayment(offer.order.customerId, {
          orderId: offer.orderId,
          offerId,
          card: {
            number: '4242424242424242',
            expiry: '12/30',
            cvv: '123',
            holder: 'DEV SKIP',
          },
        });
        const after = await prisma.offer.findUnique({
          where: { id: offerId },
          include: {
            order: { select: { orderNumber: true, status: true } },
            payment: { select: { status: true, totalAmount: true, transactionNumber: true } },
          },
        });
        console.log(
          `✅ ${after?.order.orderNumber} → order=${after?.order.status} offerFulfillment paid=${after?.payment?.status} txn=${after?.payment?.transactionNumber} amount=${after?.payment?.totalAmount}`,
        );
      } catch (err: any) {
        console.error(`❌ offer ${offerId}: ${err?.message || err}`);
      }
    }
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error('❌ Skip-payment failed:', err?.message || err);
  process.exit(1);
});
