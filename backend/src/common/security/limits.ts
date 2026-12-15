/**
 * Rate limits per route. Production values are the real ones; the test suite
 * drives every request from one loopback address, so it gets headroom instead
 * of tripping its own throttle. Anything that protects an account (rather than
 * an IP) lives in the service and is not relaxed here.
 */
const isTest = process.env.NODE_ENV === 'test';

export const rateLimit = (production: number, test = 10_000) => (isTest ? test : production);
