/**
 * Phase 0b — why ORDER notifications lack WhatsApp logs.
 */
import { createStandalonePrismaClient } from '../src/prisma/create-standalone-client';

const prisma = createStandalonePrismaClient();

async function main() {
  const orderNotifs = await prisma.notification.findMany({
    where: {
      type: 'ORDER',
      recipientRole: { in: ['CUSTOMER', 'MERCHANT', 'VENDOR'] },
      createdAt: { gte: new Date('2026-07-25T00:00:00Z') },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      recipientId: true,
      recipientRole: true,
      titleAr: true,
      createdAt: true,
      metadata: true,
    },
  });

  console.log('ORDER notifs today (customer/merchant):', orderNotifs.length);

  for (const n of orderNotifs) {
    const user = await prisma.user.findUnique({
      where: { id: n.recipientId },
      select: {
        id: true,
        phone: true,
        countryCode: true,
        whatsappOptIn: true,
        name: true,
        role: true,
      },
    });
    console.log(
      JSON.stringify({
        notifAt: n.createdAt,
        role: n.recipientRole,
        title: n.titleAr,
        userPhone: user?.phone ?? null,
        countryCode: user?.countryCode ?? null,
        optIn: user?.whatsappOptIn,
        userRole: user?.role,
        name: user?.name,
      }),
    );
  }

  const activations = await prisma.notification.findMany({
    where: {
      type: 'SUCCESS',
      createdAt: { gte: new Date('2026-07-25T00:00:00Z') },
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  console.log('\nSUCCESS notifs today:');
  for (const n of activations) {
    const meta = n.metadata as Record<string, unknown> | null;
    const user = await prisma.user.findUnique({
      where: { id: n.recipientId },
      select: { phone: true, countryCode: true, whatsappOptIn: true, name: true },
    });
    const nearbyLog = await prisma.whatsAppMessageLog.findFirst({
      where: {
        recipientUserId: n.recipientId,
        createdAt: {
          gte: new Date(n.createdAt.getTime() - 60_000),
          lte: new Date(n.createdAt.getTime() + 120_000),
        },
      },
      select: {
        templateName: true,
        deliveryStatus: true,
        errorCode: true,
        createdAt: true,
        externalMessageId: true,
      },
    });
    console.log(
      JSON.stringify({
        notifAt: n.createdAt,
        docType: meta?.docType,
        phone: user?.phone,
        optIn: user?.whatsappOptIn,
        matchedLog: nearbyLog,
      }),
    );
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
