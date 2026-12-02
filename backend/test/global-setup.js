// Starts real PostgreSQL, sets DATABASE_URL to the test database, pushes schema.
const { execFileSync } = require('child_process');
const path = require('path');
const { makePg, ensureStarted, ensureDatabase, PORT } = require('../scripts/pg-manager');

module.exports = async () => {
  const pg = makePg();
  globalThis.__PG__ = pg;
  await ensureStarted(pg);
  await ensureDatabase(pg, 'nova_market_test');
  process.env.DATABASE_URL = `postgresql://postgres:postgres@localhost:${PORT}/nova_market_test`;
  process.env.JWT_ACCESS_SECRET = 'test-access-secret';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  process.env.JWT_ACCESS_TTL = '15m';
  process.env.REFRESH_TOKEN_TTL_DAYS = '30';
  process.env.MAIL_DRIVER = 'log';
  // Apply schema (db push: fast, no migration files needed for tests)
  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'db', 'push', '--skip-generate', '--force-reset'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env },
    stdio: 'inherit',
  });
};
