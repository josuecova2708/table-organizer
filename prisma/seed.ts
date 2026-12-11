import { PrismaClient } from '@prisma/client';
import { seedDemoWorkspace, DEMO_SEED_COUNTS } from '../src/lib/demo-seed';

const prisma = new PrismaClient();

const PRIVATE_WORKSPACE_ID = 'private';
const SAMPLE_DEMO_ID = 'demo-sample';

/**
 * Idempotent seed:
 * - ensures the (empty) private workspace exists, without touching its data;
 * - (re)creates one sample demo workspace for local development.
 * All guest names are invented.
 */
async function main() {
  await prisma.workspace.upsert({
    where: { id: PRIVATE_WORKSPACE_ID },
    update: {},
    create: { id: PRIVATE_WORKSPACE_ID, name: 'Private workspace', isDemo: false },
  });

  await prisma.workspace.upsert({
    where: { id: SAMPLE_DEMO_ID },
    update: { createdAt: new Date() },
    create: { id: SAMPLE_DEMO_ID, name: 'Sample demo workspace', isDemo: true },
  });
  await prisma.$transaction((tx) => seedDemoWorkspace(tx, SAMPLE_DEMO_ID));

  console.log(
    `Seeded private workspace and sample demo (${DEMO_SEED_COUNTS.guests} guests, ` +
      `${DEMO_SEED_COUNTS.tables} tables, ${DEMO_SEED_COUNTS.groups} groups).`
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
