/**
 * Seed: 8 multi-item (مجمّع) Audi/BMW orders in COLLECTING_OFFERS
 * with pending offers from two vendors. Reveal opens at local 19:15
 * so the minute cron can transition → AWAITING_SELECTION naturally.
 *
 * Customer final price on every offer = 106 AED:
 *   unit_price 1 + shipping 5 + platform commission min 100
 *
 * Only order 07 has warranty (1month) on all its offers.
 *
 * Usage (from backend/):
 *   npx tsx scripts/seed-collecting-offers-multi-audi-bmw.ts
 *
 * Requires DATABASE_URL in backend/.env. Backend must be running before reveal.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { OrderStatus, Prisma } from '@prisma/client';
import { PrismaClient } from '../src/prisma/client';
import { createDatabasePool } from '../src/prisma/pg-pool';

const CUSTOMER_ID = '2d1d3bda-1fca-4572-be95-41221a3c1141';
const CUSTOMER_EMAIL = 'ellipp@yahoo.com';
const VENDOR1_ID = '5f0ea599-c4d0-44e0-8986-9f5555fdaade';
const VENDOR1_EMAIL = 'khurayef@yahoo.com';
const VENDOR2_ID = '4e3fb439-d767-44d3-9543-a74967a15bd4';
const VENDOR2_EMAIL = 'joodelyad@gmail.com';

const ORDER_NUMBERS = [
  'ORD-TEST-CO-MULTI-01',
  'ORD-TEST-CO-MULTI-02',
  'ORD-TEST-CO-MULTI-03',
  'ORD-TEST-CO-MULTI-04',
  'ORD-TEST-CO-MULTI-05',
  'ORD-TEST-CO-MULTI-06',
  'ORD-TEST-CO-MULTI-07',
  'ORD-TEST-CO-MULTI-08',
] as const;

const UNIT_PRICE = 1;
const SHIPPING_COST = 5;
/** Expected customer-facing total: 1 + 5 + max(round(1*0.25), 100) = 106 */

const FALLBACK_PART_IMAGES = [
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/mt2nsjij4/1785089823969_vhervh.PNG',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/marketplace-uploads/order-draft/fff4e6af-20cd-4274-874d-98535e434527/orders/parts/n59fzxxjl/1785089823792_mdcl6.PNG',
];
const FALLBACK_OFFER_IMAGES = [
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.5117265946420609.PNG',
  'https://yhasbbmieqcgyjktgyro.supabase.co/storage/v1/object/public/offer-attachments/0.9692835320467281.PNG',
];

type PartSpec = {
  name: string;
  description: string;
  notes: string;
  /** If false, neither vendor offers on this part */
  withOffers: boolean;
  weightKg: number;
};

type OrderSpec = {
  orderNumber: (typeof ORDER_NUMBERS)[number];
  vehicleMake: 'Audi' | 'BMW';
  vehicleModel: string;
  vehicleYear: number;
  vin: string;
  warrantyOnOffers: boolean;
  parts: PartSpec[];
};

const ORDER_SPECS: OrderSpec[] = [
  {
    orderNumber: 'ORD-TEST-CO-MULTI-01',
    vehicleMake: 'BMW',
    vehicleModel: 'X5',
    vehicleYear: 2021,
    vin: 'VIN-TEST-CO-MULTI-01',
    warrantyOnOffers: false,
    parts: [
      { name: 'مساعد أمامي', description: 'مساعد أمامي أصلي — BMW X5 2021', notes: 'يفضّل مستعمل مفحوص', withOffers: true, weightKg: 4.5 },
      { name: 'دينمو', description: 'دينمو أصلي — BMW X5 2021', notes: 'بحالة جيدة', withOffers: true, weightKg: 8.0 },
      { name: 'حساس مكيف', description: 'حساس مكيف — BMW X5 2021', notes: 'أصلي مستعمل', withOffers: true, weightKg: 0.6 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-02',
    vehicleMake: 'Audi',
    vehicleModel: 'A4',
    vehicleYear: 2019,
    vin: 'VIN-TEST-CO-MULTI-02',
    warrantyOnOffers: false,
    parts: [
      { name: 'طلمبة ماء', description: 'طلمبة ماء — Audi A4 2019', notes: 'أصلي مستعمل', withOffers: true, weightKg: 2.2 },
      { name: 'كمبروسر مكيف', description: 'كمبروسر مكيف — Audi A4 2019', notes: 'مفحوص', withOffers: true, weightKg: 7.5 },
      { name: 'فلتر زيت', description: 'فلتر زيت — Audi A4 2019', notes: 'بدون عروض متوقعة', withOffers: false, weightKg: 0.4 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-03',
    vehicleMake: 'BMW',
    vehicleModel: '320i',
    vehicleYear: 2020,
    vin: 'VIN-TEST-CO-MULTI-03',
    warrantyOnOffers: false,
    parts: [
      { name: 'ردياتير', description: 'ردياتير تبريد — BMW 320i 2020', notes: 'مستعمل نظيف', withOffers: true, weightKg: 6.0 },
      { name: 'كاتينة توقيت', description: 'كاتينة توقيت — BMW 320i 2020', notes: 'بلا عروض', withOffers: false, weightKg: 1.5 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-04',
    vehicleMake: 'Audi',
    vehicleModel: 'Q5',
    vehicleYear: 2022,
    vin: 'VIN-TEST-CO-MULTI-04',
    warrantyOnOffers: false,
    parts: [
      { name: 'مساعد خلفي', description: 'مساعد خلفي — Audi Q5 2022', notes: 'أصلي', withOffers: true, weightKg: 4.0 },
      { name: 'طرمبة بنزين', description: 'طرمبة بنزين — Audi Q5 2022', notes: 'مفحوصة', withOffers: true, weightKg: 1.8 },
      { name: 'حساس ABS', description: 'حساس ABS — Audi Q5 2022', notes: 'أصلي مستعمل', withOffers: true, weightKg: 0.5 },
      { name: 'مروحة تبريد', description: 'مروحة تبريد — Audi Q5 2022', notes: 'بحالة جيدة', withOffers: true, weightKg: 3.2 },
      { name: 'علبة دركسون', description: 'علبة دركسون — Audi Q5 2022', notes: 'مستعمل نظيف', withOffers: true, weightKg: 9.0 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-05',
    vehicleMake: 'BMW',
    vehicleModel: 'X3',
    vehicleYear: 2018,
    vin: 'VIN-TEST-CO-MULTI-05',
    warrantyOnOffers: false,
    parts: [
      { name: 'دينمو', description: 'دينمو — BMW X3 2018', notes: 'مفحوص', withOffers: true, weightKg: 7.8 },
      { name: 'كمبروسر مكيف', description: 'كمبروسر مكيف — BMW X3 2018', notes: 'أصلي مستعمل', withOffers: true, weightKg: 7.2 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-06',
    vehicleMake: 'Audi',
    vehicleModel: 'A6',
    vehicleYear: 2021,
    vin: 'VIN-TEST-CO-MULTI-06',
    warrantyOnOffers: false,
    parts: [
      { name: 'طلمبة ماء', description: 'طلمبة ماء — Audi A6 2021', notes: 'أصلي', withOffers: true, weightKg: 2.0 },
      { name: 'حساس مكيف', description: 'حساس مكيف — Audi A6 2021', notes: 'مستعمل', withOffers: true, weightKg: 0.55 },
      { name: 'مساعد أمامي', description: 'مساعد أمامي — Audi A6 2021', notes: 'مفحوص', withOffers: true, weightKg: 4.3 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-07',
    vehicleMake: 'BMW',
    vehicleModel: 'X6',
    vehicleYear: 2020,
    vin: 'VIN-TEST-CO-MULTI-07',
    warrantyOnOffers: true,
    parts: [
      { name: 'ردياتير', description: 'ردياتير — BMW X6 2020', notes: 'مع ضمان شهر من التاجر', withOffers: true, weightKg: 6.5 },
      { name: 'دينمو', description: 'دينمو — BMW X6 2020', notes: 'مع ضمان شهر من التاجر', withOffers: true, weightKg: 8.2 },
    ],
  },
  {
    orderNumber: 'ORD-TEST-CO-MULTI-08',
    vehicleMake: 'Audi',
    vehicleModel: 'Q7',
    vehicleYear: 2019,
    vin: 'VIN-TEST-CO-MULTI-08',
    warrantyOnOffers: false,
    parts: [
      { name: 'طرمبة بنزين', description: 'طرمبة بنزين — Audi Q7 2019', notes: 'بدون ضمان', withOffers: true, weightKg: 1.9 },
      { name: 'حساس ABS', description: 'حساس ABS — Audi Q7 2019', notes: 'بدون ضمان', withOffers: true, weightKg: 0.45 },
    ],
  },
];

const pool = createDatabasePool();
const prisma = new PrismaClient({
  adapter: new PrismaPg(pool),
  log: ['error'],
});

function nextLocalRevealAt(hour = 19, minute = 15): Date {
  const now = new Date();
  const target = new Date(now);
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

function pickRoundRobin<T>(items: T[], index: number): T {
  return items[index % items.length];
}

async function loadImagePools(): Promise<{ partImages: string[]; offerImages: string[] }> {
  const parts = await prisma.orderPart.findMany({
    where: { images: { isEmpty: false } },
    select: { images: true },
    take: 80,
    orderBy: { createdAt: 'desc' },
  });
  const offers = await prisma.offer.findMany({
    where: { offerImage: { not: null } },
    select: { offerImage: true },
    take: 80,
    orderBy: { createdAt: 'desc' },
  });

  const partImages = Array.from(
    new Set(parts.flatMap((p) => p.images).filter((u) => typeof u === 'string' && u.startsWith('http'))),
  );
  const offerImages = Array.from(
    new Set(
      offers
        .map((o) => o.offerImage)
        .filter((u): u is string => typeof u === 'string' && u.startsWith('http')),
    ),
  );

  return {
    partImages: partImages.length ? partImages : FALLBACK_PART_IMAGES,
    offerImages: offerImages.length ? offerImages : FALLBACK_OFFER_IMAGES,
  };
}

async function assertActors(): Promise<{ store1Id: string; store2Id: string; store1Name: string; store2Name: string }> {
  const customer = await prisma.user.findUnique({ where: { id: CUSTOMER_ID } });
  if (!customer) throw new Error(`Customer not found: ${CUSTOMER_ID}`);
  if (customer.email?.toLowerCase() !== CUSTOMER_EMAIL.toLowerCase()) {
    throw new Error(`Customer email mismatch: expected ${CUSTOMER_EMAIL}, got ${customer.email}`);
  }

  const v1 = await prisma.user.findUnique({ where: { id: VENDOR1_ID } });
  const v2 = await prisma.user.findUnique({ where: { id: VENDOR2_ID } });
  if (!v1) throw new Error(`Vendor1 not found: ${VENDOR1_ID}`);
  if (!v2) throw new Error(`Vendor2 not found: ${VENDOR2_ID}`);
  if (v1.email?.toLowerCase() !== VENDOR1_EMAIL.toLowerCase()) {
    throw new Error(`Vendor1 email mismatch: expected ${VENDOR1_EMAIL}, got ${v1.email}`);
  }
  if (v2.email?.toLowerCase() !== VENDOR2_EMAIL.toLowerCase()) {
    throw new Error(`Vendor2 email mismatch: expected ${VENDOR2_EMAIL}, got ${v2.email}`);
  }

  const store1 = await prisma.store.findFirst({ where: { ownerId: VENDOR1_ID } });
  const store2 = await prisma.store.findFirst({ where: { ownerId: VENDOR2_ID } });
  if (!store1) throw new Error(`No store for vendor1 ${VENDOR1_EMAIL} (${VENDOR1_ID})`);
  if (!store2) throw new Error(`No store for vendor2 ${VENDOR2_EMAIL} (${VENDOR2_ID})`);

  return {
    store1Id: store1.id,
    store2Id: store2.id,
    store1Name: store1.name,
    store2Name: store2.name,
  };
}

async function cleanupPrevious(): Promise<void> {
  const existing = await prisma.order.findMany({
    where: { orderNumber: { in: [...ORDER_NUMBERS] } },
    select: { id: true, orderNumber: true },
  });
  if (!existing.length) return;

  const orderIds = existing.map((o) => o.id);
  console.log(`Cleaning ${existing.length} previous seed order(s)...`);

  await prisma.$transaction(async (tx) => {
    await tx.order.updateMany({
      where: { id: { in: orderIds } },
      data: { acceptedOfferId: null },
    });

    const offers = await tx.offer.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const offerIds = offers.map((o) => o.id);

    if (offerIds.length) {
      await tx.offerRejection.deleteMany({ where: { offerId: { in: offerIds } } });
      await tx.review.deleteMany({ where: { offerId: { in: offerIds } } });
      await tx.verificationDocument.deleteMany({ where: { offerId: { in: offerIds } } });
      await tx.verificationTask.deleteMany({ where: { offerId: { in: offerIds } } });
    }

    const payments = await tx.paymentTransaction.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const paymentIds = payments.map((p) => p.id);
    const escrows = await tx.escrowTransaction.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const escrowIds = escrows.map((e) => e.id);

    if (paymentIds.length || escrowIds.length) {
      await tx.walletTransaction.deleteMany({
        where: {
          OR: [
            ...(paymentIds.length ? [{ paymentId: { in: paymentIds } }] : []),
            ...(escrowIds.length ? [{ escrowId: { in: escrowIds } }] : []),
          ],
        },
      });
    }

    await tx.escrowTransaction.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.invoice.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.paymentTransaction.deleteMany({ where: { orderId: { in: orderIds } } });

    const shipments = await tx.shipment.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const shipmentIds = shipments.map((s) => s.id);
    if (shipmentIds.length) {
      await tx.shipmentStatusLog.deleteMany({ where: { shipmentId: { in: shipmentIds } } });
    }
    if (offerIds.length) {
      await tx.offer.updateMany({
        where: { id: { in: offerIds } },
        data: { cartShipmentId: null, shippedFromCart: false, shippedFromCartAt: null },
      });
    }
    await tx.shipment.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.shippingWaybill.deleteMany({ where: { orderId: { in: orderIds } } });

    const returns = await tx.returnRequest.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const disputes = await tx.dispute.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const caseIds = [...returns.map((r) => r.id), ...disputes.map((d) => d.id)];
    if (caseIds.length) {
      await tx.caseMessage.deleteMany({ where: { caseId: { in: caseIds } } });
    }
    await tx.returnRequest.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.dispute.deleteMany({ where: { orderId: { in: orderIds } } });

    await tx.violation.updateMany({
      where: { orderId: { in: orderIds } },
      data: { orderId: null },
    });
    await tx.verificationDocument.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.verificationTask.deleteMany({ where: { orderId: { in: orderIds } } });

    const chats = await tx.orderChat.findMany({
      where: { orderId: { in: orderIds } },
      select: { id: true },
    });
    const chatIds = chats.map((c) => c.id);
    if (chatIds.length) {
      await tx.orderChatMessage.deleteMany({ where: { chatId: { in: chatIds } } });
    }
    await tx.orderChat.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.orderShippingAddress.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.review.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.auditLog.deleteMany({ where: { orderId: { in: orderIds } } });

    await tx.offer.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.orderPart.deleteMany({ where: { orderId: { in: orderIds } } });
    await tx.order.deleteMany({ where: { id: { in: orderIds } } });
  });
}

function makeOfferNumber(orderIdx: number, partIdx: number, storeIdx: number): string {
  return `OFR-TEST-CO-${String(orderIdx + 1).padStart(2, '0')}${partIdx + 1}${storeIdx}`;
}

async function seedOrders(args: {
  store1Id: string;
  store2Id: string;
  store1Name: string;
  store2Name: string;
  partImages: string[];
  offerImages: string[];
  revealAt: Date;
  stopAt: Date;
}): Promise<{ orderCount: number; offerCount: number; partCount: number }> {
  const { store1Id, store2Id, store1Name, store2Name, partImages, offerImages, revealAt, stopAt } = args;
  const createdAt = new Date(Date.now() - 3 * 60 * 60 * 1000);
  let offerCount = 0;
  let partCount = 0;

  for (let oi = 0; oi < ORDER_SPECS.length; oi++) {
    const spec = ORDER_SPECS[oi];
    const firstPart = spec.parts[0];
    const firstImage = pickRoundRobin(partImages, oi);

    const order = await prisma.order.create({
      data: {
        orderNumber: spec.orderNumber,
        customerId: CUSTOMER_ID,
        storeId: null,
        status: OrderStatus.COLLECTING_OFFERS,
        vehicleMake: spec.vehicleMake,
        vehicleModel: spec.vehicleModel,
        vehicleYear: spec.vehicleYear,
        vin: spec.vin,
        partName: firstPart.name,
        partDescription: `طلب مجمّع اختبار — ${spec.vehicleMake} ${spec.vehicleModel} ${spec.vehicleYear} — ${spec.parts.length} قطع.`,
        partImages: [firstImage] as Prisma.InputJsonValue,
        conditionPref: 'used',
        warrantyPreferred: spec.warrantyOnOffers,
        requestType: 'multiple',
        shippingType: 'combined',
        revealOffersAt: revealAt,
        offersStopAt: stopAt,
        selectionDeadlineAt: null,
        createdAt,
        updatedAt: createdAt,
        parts: {
          create: spec.parts.map((p, pi) => ({
            name: p.name,
            description: p.description,
            notes: p.notes,
            images: [pickRoundRobin(partImages, oi * 10 + pi)],
            quantity: 1,
            createdAt,
            updatedAt: createdAt,
          })),
        },
      },
      include: { parts: { orderBy: { createdAt: 'asc' } } },
    });

    partCount += order.parts.length;

    // Match parts by name order (created in same order)
    for (let pi = 0; pi < spec.parts.length; pi++) {
      const partSpec = spec.parts[pi];
      if (!partSpec.withOffers) continue;
      const part = order.parts[pi];
      if (!part) throw new Error(`Missing part row for ${spec.orderNumber} index ${pi}`);

      const vendors = [
        { storeId: store1Id, storeName: store1Name, storeIdx: 1 },
        { storeId: store2Id, storeName: store2Name, storeIdx: 2 },
      ];

      for (const v of vendors) {
        const offerCreatedAt = new Date(createdAt.getTime() + (pi + 1) * 12 * 60 * 1000 + v.storeIdx * 3 * 60 * 1000);
        await prisma.offer.create({
          data: {
            offerNumber: makeOfferNumber(oi, pi, v.storeIdx),
            orderId: order.id,
            orderPartId: part.id,
            storeId: v.storeId,
            unitPrice: UNIT_PRICE,
            weightKg: partSpec.weightKg,
            shippingCost: SHIPPING_COST,
            hasWarranty: spec.warrantyOnOffers,
            warrantyDuration: spec.warrantyOnOffers ? '1month' : null,
            deliveryDays: 'd1_3',
            condition: 'used_clean',
            partType: 'standard',
            notes: `${partSpec.name} مستعمل مفحوص — ${v.storeName}${spec.warrantyOnOffers ? ' · ضمان شهر' : ''}`,
            offerImage: pickRoundRobin(offerImages, oi * 20 + pi * 2 + v.storeIdx),
            status: 'pending',
            canEditUntil: stopAt,
            isWithdrawn: false,
            createdAt: offerCreatedAt,
            updatedAt: offerCreatedAt,
          },
        });
        offerCount += 1;
      }
    }
  }

  return { orderCount: ORDER_SPECS.length, offerCount, partCount };
}

async function main() {
  console.log(`\nSeed COLLECTING_OFFERS multi @ ${new Date().toISOString()}\n`);

  const revealAt = nextLocalRevealAt(19, 15);
  const stopAt = new Date(revealAt.getTime() - 60 * 60 * 1000);
  const msUntil = revealAt.getTime() - Date.now();

  console.log(`Local reveal target : ${revealAt.toString()}`);
  console.log(`UTC revealOffersAt  : ${revealAt.toISOString()}`);
  console.log(`UTC offersStopAt    : ${stopAt.toISOString()}`);
  console.log(`Ms until reveal     : ${msUntil}\n`);

  const actors = await assertActors();
  console.log(`Customer : ${CUSTOMER_EMAIL} (${CUSTOMER_ID})`);
  console.log(`Store 1  : ${actors.store1Name} (${actors.store1Id}) ← ${VENDOR1_EMAIL}`);
  console.log(`Store 2  : ${actors.store2Name} (${actors.store2Id}) ← ${VENDOR2_EMAIL}\n`);

  const images = await loadImagePools();
  console.log(`Part image pool : ${images.partImages.length}`);
  console.log(`Offer image pool: ${images.offerImages.length}\n`);

  await cleanupPrevious();

  const result = await seedOrders({
    ...actors,
    partImages: images.partImages,
    offerImages: images.offerImages,
    revealAt,
    stopAt,
  });

  const verify = await prisma.order.findMany({
    where: { orderNumber: { in: [...ORDER_NUMBERS] } },
    include: {
      parts: { include: { offers: { select: { id: true, storeId: true, hasWarranty: true, unitPrice: true, shippingCost: true } } } },
    },
    orderBy: { orderNumber: 'asc' },
  });

  console.log('\nCreated orders:');
  for (const o of verify) {
    const offerParts = o.parts.filter((p) => p.offers.length > 0).length;
    const bareParts = o.parts.filter((p) => p.offers.length === 0).length;
    const warranties = o.parts.flatMap((p) => p.offers).filter((of) => of.hasWarranty).length;
    console.log(
      `  ${o.orderNumber} [${o.status}] ${o.vehicleMake} ${o.vehicleModel} ${o.vehicleYear} | parts=${o.parts.length} offered=${offerParts} bare=${bareParts} offers=${o.parts.reduce((n, p) => n + p.offers.length, 0)} warrantyOffers=${warranties}`,
    );
  }

  console.log(`\nTotals: orders=${result.orderCount} parts=${result.partCount} offers=${result.offerCount}`);
  console.log(`Customer-facing price per offer: ${UNIT_PRICE} + ${SHIPPING_COST} + 100 commission = 106 AED`);

  if (msUntil < 60_000) {
    console.warn('\nWARNING: less than 1 minute until reveal — cron may fire very soon.');
  }
  console.log('\nReminder: keep the backend running so handleCollectingOffersReveal can open selection at 19:15 local.\n');
}

main()
  .catch((err) => {
    console.error('\nSeed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
