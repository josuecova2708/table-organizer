import { execSync } from 'node:child_process';

/**
 * Refuses to run against anything but a disposable test database, then
 * applies the migrations to it. The tests wipe all data between cases.
 */
export default function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error('Set TEST_DATABASE_URL to a disposable Postgres database to run integration tests.');
  }

  const databaseName = new URL(url).pathname.replace(/^\//, '');
  const optedIn = process.env.ALLOW_NON_TEST_DATABASE === '1';
  if (!/test/i.test(databaseName) && !optedIn) {
    throw new Error(
      `Refusing to run integration tests: database "${databaseName}" does not look disposable ` +
        '(its name must contain "test"). These tests delete all data. ' +
        'Set ALLOW_NON_TEST_DATABASE=1 only if wiping this database is fine.'
    );
  }

  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  });
}
