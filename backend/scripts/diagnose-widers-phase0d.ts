import { createStandalonePrismaClient } from '../src/prisma/create-standalone-client';

const prisma = createStandalonePrismaClient();

async function main() {
  const acts = await prisma.notification.findMany({
    where: { type: 'SUCCESS' },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      recipientId: true,
      createdAt: true,
      titleAr: true,
      metadata: true,
    },
  });
  console.log('Recent SUCCESS notifications:');
  for (const a of acts) {
    console.log(JSON.stringify({ ...a, metadata: a.metadata }));
  }

  // User cb84b131 from welcome log
  const uid = 'cb84b131-b2a9-4a0d-968b-5a3e136891f6';
  const notifs = await prisma.notification.findMany({
    where: {
      recipientId: uid,
      createdAt: {
        gte: new Date('2026-07-25T19:00:00Z'),
        lte: new Date('2026-07-25T19:30:00Z'),
      },
    },
    orderBy: { createdAt: 'asc' },
  });
  console.log('\nNotifs for welcome recipient 19:00-19:30:');
  console.log(JSON.stringify(notifs, null, 2));
}

main()
  .catch(console.error)
  .finally(async () => prisma.$disconnect());
