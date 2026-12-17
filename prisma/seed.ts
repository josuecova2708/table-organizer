import { PrismaClient } from '@prisma/client';
import { seedDemoWorkspace, DEMO_SEED_COUNTS } from '../src/lib/demo-seed';

const prisma = new PrismaClient();

const SAMPLE_DEMO_ID = 'demo-sample';

/**
 * Idempotent seed: (re)creates one sample demo workspace for local
 * development. Accounts are created through the sign-up page.
 * All guest names are invented.
 */
async function main() {
  await prisma.workspace.upsert({
    where: { id: SAMPLE_DEMO_ID },
    update: { createdAt: new Date() },
    create: { id: SAMPLE_DEMO_ID, name: 'Sample demo workspace', isDemo: true },
  });
  await prisma.$transaction((tx) => seedDemoWorkspace(tx, SAMPLE_DEMO_ID));

  console.log(
    `Seeded the sample demo (${DEMO_SEED_COUNTS.guests} guests, ` +
      `${DEMO_SEED_COUNTS.tables} tables, ${DEMO_SEED_COUNTS.groups} groups).`
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
