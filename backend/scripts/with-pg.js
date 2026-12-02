// Runs a command with a live Postgres and DATABASE_URL set.
// Usage: node scripts/with-pg.js <cmd> [args...]
//   e.g. node scripts/with-pg.js prisma migrate dev
const { spawn } = require('child_process');
const { makePg, ensureStarted, ensureDatabase, PORT } = require('./pg-manager');

(async () => {
  const pg = makePg();
  await ensureStarted(pg);
  await ensureDatabase(pg, 'nova_market');
  const [cmd, ...args] = process.argv.slice(2);
  if (!cmd) { console.error('missing command'); process.exit(2); }
  const env = {
    ...process.env,
    DATABASE_URL: `postgresql://postgres:postgres@localhost:${PORT}/nova_market`,
  };
  const bin = cmd === 'prisma' ? process.execPath : cmd;
  const finalArgs = cmd === 'prisma'
    ? [require.resolve('prisma/build/index.js'), ...args]
    : args;
  const child = spawn(bin, finalArgs, { stdio: 'inherit', env });
  child.on('exit', (code) => {
    pg.stop().finally(() => process.exit(code ?? 0));
  });
})().catch((e) => { console.error(e); process.exit(1); });
