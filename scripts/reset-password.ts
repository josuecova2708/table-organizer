/**
 * Admin only: resets an account whose owner lost both the password and the
 * recovery code. Sets a random temporary password and a new recovery code,
 * signs out every session, and prints both once so you can hand them over.
 *
 *   npm run admin:reset-password -- --email someone@example.com
 *
 * Check that the person asking really owns the email before running it:
 * the app never verifies email addresses.
 */
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { generateRecoveryCode, hashSecret, normalizeRecoveryCode } from '../src/lib/password';

async function main() {
  const index = process.argv.indexOf('--email');
  const email = index > -1 ? process.argv[index + 1]?.trim().toLowerCase() : undefined;
  if (!email) throw new Error('Usage: npm run admin:reset-password -- --email someone@example.com');

  const prisma = new PrismaClient();
  try {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) throw new Error(`No account with the email ${email}`);

    const temporaryPassword = randomBytes(12).toString('base64url');
    const recoveryCode = generateRecoveryCode();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashSecret(temporaryPassword),
        recoveryCodeHash: await hashSecret(normalizeRecoveryCode(recoveryCode)),
        sessionVersion: { increment: 1 },
      },
    });

    console.log(`Reset ${email}. Every session was signed out.`);
    console.log(`Temporary password: ${temporaryPassword}`);
    console.log(`New recovery code:  ${recoveryCode}`);
    console.log('Ask them to change the password after logging in.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
