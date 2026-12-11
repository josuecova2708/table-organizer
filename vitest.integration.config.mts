import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? '';

/**
 * Integration tests: real route handlers + Prisma against a disposable
 * Postgres given by TEST_DATABASE_URL (its database name must contain "test").
 */
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    include: ['tests/integration/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/integration/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: testDatabaseUrl,
      DIRECT_URL: testDatabaseUrl,
      SESSION_SECRET: 'integration-test-secret-at-least-32-characters',
      AUTH_PASSWORD: 'integration-test-password',
      CRON_SECRET: 'integration-test-cron-secret',
      DEMO_MAX_PER_IP: '3',
      DEMO_MAX_ACTIVE: '4',
    },
  },
});
