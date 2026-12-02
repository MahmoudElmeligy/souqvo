// Starts/stops a real PostgreSQL server (embedded-postgres npm package).
// The workspace has no system postgres server binaries, so every dev/test
// command that needs the DB goes through this manager.
// Data is persistent in backend/.pgdata (gitignored).
const path = require('path');
const EmbeddedPostgres = require('embedded-postgres').default;

const PORT = 5433;
const DB_DIR = path.join(__dirname, '..', '.pgdata');

function makePg() {
  return new EmbeddedPostgres({
    databaseDir: DB_DIR,
    user: 'postgres',
    password: 'postgres',
    port: PORT,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C.UTF-8'],
  });
}

async function ensureStarted(pg) {
  // initdb refuses a non-empty dir, so only initialise on first run
  if (!require('fs').existsSync(path.join(DB_DIR, 'PG_VERSION'))) await pg.initialise();
  try {
    await pg.start();
  } catch (e) {
    if (!/already running|lock file|could not bind/i.test(String(e && e.message))) throw e;
  }
}

async function ensureDatabase(pg, name) {
  try {
    await pg.createDatabase(name);
  } catch (e) {
    if (!/already exists/i.test(String(e && e.message))) throw e;
  }
}

module.exports = { makePg, ensureStarted, ensureDatabase, PORT, DB_DIR };
