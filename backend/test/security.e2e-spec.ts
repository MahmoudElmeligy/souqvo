import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';

describe('Security: cross-site request forgery guard (phase 27)', () => {
  let app: INestApplication; let http: any;
  const api = '/api';
  const allowed = 'http://localhost:5173';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    http = request(app.getHttpServer());
  });
  afterAll(async () => { await app.close(); });

  it('blocks a state-changing request that carries a foreign Origin', async () => {
    const r = await http.post(`${api}/auth/login`).set('Origin', 'https://evil.example').send({ email: 'a@b.co', password: 'x' });
    expect(r.status).toBe(403);
    expect(String(r.body.message)).toContain('Cross-origin');
  });

  it('blocks a foreign Referer when no Origin is present', async () => {
    const r = await http.post(`${api}/auth/login`).set('Referer', 'https://evil.example/page').send({ email: 'a@b.co', password: 'x' });
    expect(r.status).toBe(403);
  });

  it('lets an allowed frontend origin through to normal validation', async () => {
    const r = await http.post(`${api}/auth/login`).set('Origin', allowed).send({ email: 'nobody@example.com', password: 'wrong-pass' });
    expect(r.status).not.toBe(403);
    expect([400, 401]).toContain(r.status);
  });

  it('lets a non-browser client with no Origin through', async () => {
    const r = await http.post(`${api}/auth/login`).send({ email: 'nobody@example.com', password: 'wrong-pass' });
    expect([400, 401]).toContain(r.status);
  });

  it('does not block safe methods from any origin', async () => {
    const r = await http.get(`${api}/products?limit=1`).set('Origin', 'https://evil.example');
    expect(r.status).toBe(200);
  });

  it('honours ALLOWED_ORIGINS as a comma-separated list', async () => {
    const before = process.env.ALLOWED_ORIGINS;
    process.env.ALLOWED_ORIGINS = 'https://souqvo-web.onrender.com, https://staging.example';
    try {
      const ok = await http.post(`${api}/auth/login`).set('Origin', 'https://staging.example').send({ email: 'nobody@example.com', password: 'wrong-pass' });
      expect(ok.status).not.toBe(403);
      const bad = await http.post(`${api}/auth/login`).set('Origin', 'https://other.example').send({ email: 'nobody@example.com', password: 'wrong-pass' });
      expect(bad.status).toBe(403);
    } finally {
      if (before === undefined) delete process.env.ALLOWED_ORIGINS; else process.env.ALLOWED_ORIGINS = before;
    }
  });
});
