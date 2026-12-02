// Deterministic test env (fixed port from scripts/pg-manager.js).
process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5433/nova_market_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
process.env.JWT_ACCESS_TTL = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '30';
process.env.MAIL_DRIVER = 'log';
process.env.NODE_ENV = 'test';
