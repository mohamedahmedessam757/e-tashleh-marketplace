import { createStandalonePrismaClient } from '../src/prisma/create-standalone-client';

const prisma = createStandalonePrismaClient();

async function main() {
  const phone = '+966565048183';
  const logs = await prisma.whatsAppMessageLog.findMany({
    where: {
      phone,
      createdAt: { gte: new Date('2026-07-25T16:00:00Z') },
    },
    orderBy: { createdAt: 'desc' },
    select: {
      templateName: true,
      deliveryStatus: true,
      recipientUserId: true,
      createdAt: true,
      externalMessageId: true,
      metadata: true,
      errorMessage: true,
    },
  });
  console.log('Logs for activation phone today:');
  console.log(JSON.stringify(logs, null, 2));

  // Any txn_* ever?
  const txn = await prisma.whatsAppMessageLog.findMany({
    where: { templateName: { contains: 'txn_' } },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { templateName: true, phone: true, deliveryStatus: true, createdAt: true, errorCode: true },
  });
  console.log('\nAny txn_* logs ever (10):');
  console.log(JSON.stringify(txn, null, 2));

  const count = await prisma.whatsAppMessageLog.groupBy({
    by: ['templateName'],
    _count: true,
  });
  console.log('\nAll template counts:');
  console.log(JSON.stringify(count, null, 2));
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
