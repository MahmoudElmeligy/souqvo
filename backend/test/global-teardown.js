module.exports = async () => {
  const pg = globalThis.__PG__;
  if (pg) await pg.stop();
};
