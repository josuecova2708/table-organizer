/**
 * One-off, after the move from the shared password to accounts: gives the
 * old "private" workspace to an account as one of its events. Nothing is
 * deleted. Sign up first, then run:
 *
 *   npm run admin:claim-private -- --email you@example.com
 */
import { PrismaClient } from '@prisma/client';

const PRIVATE_WORKSPACE_ID = 'private';

async function main() {
  const index = process.argv.indexOf('--email');
  const email = index > -1 ? process.argv[index + 1]?.trim().toLowerCase() : undefined;
  if (!email) throw new Error('Usage: npm run admin:claim-private -- --email you@example.com');

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) throw new Error(`No account with the email ${email}. Sign up first.`);

    const workspace = await prisma.workspace.findUnique({
      where: { id: PRIVATE_WORKSPACE_ID },
      select: { isDemo: true, name: true, _count: { select: { members: true, guests: true, tables: true } } },
    });
    if (!workspace || workspace.isDemo) throw new Error('There is no private workspace to claim.');
    if (workspace._count.members > 0) throw new Error('The private workspace already belongs to an account.');

    await prisma.$transaction([
      prisma.workspaceMember.create({ data: { workspaceId: PRIVATE_WORKSPACE_ID, userId: user.id, role: 'OWNER' } }),
      ...(workspace.name === 'Private workspace'
        ? [prisma.workspace.update({ where: { id: PRIVATE_WORKSPACE_ID }, data: { name: 'My wedding' } })]
        : []),
    ]);
    console.log(
      `The private workspace (${workspace._count.tables} tables, ${workspace._count.guests} guests) is now an event of ${email}.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
