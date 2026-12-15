import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHmac } from 'crypto';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

const SECRET = 'whsec_test_secret';

describe('Inbound webhooks (phase 35)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('hex');
  const payload = { id: 'evt_1', type: 'payment.succeeded', amount: 500 };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma); await seedRbac();
  });
  afterAll(async () => { await app.close(); delete process.env.WEBHOOK_SECRET; });

  it('refuses to accept anything until the shared secret is configured', async () => {
    delete process.env.WEBHOOK_SECRET;
    const body = JSON.stringify(payload);
    await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').set('x-webhook-signature', sign(body)).send(body).expect(503);
  });

  it('rejects a missing or wrong signature and unknown providers', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    const body = JSON.stringify(payload);
    await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').send(body).expect(401);
    await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').set('x-webhook-signature', 'deadbeef').send(body).expect(401);
    await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').set('x-webhook-signature', sign(body + 'x')).send(body).expect(401);
    await http.post(`${api}/webhooks/paypal`).set('Content-Type', 'application/json').set('x-webhook-signature', sign(body)).send(body).expect(400);
    expect(await prisma.webhookEvent.count()).toBe(0);
  });

  it('accepts a signed delivery once and stores it for staff', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    const body = JSON.stringify(payload);
    const ok = await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').set('x-webhook-signature', sign(body)).send(body).expect(201);
    expect(ok.body.received).toBe(true); expect(ok.body.duplicate).toBe(false);
    const stored = await prisma.webhookEvent.findFirstOrThrow({ where: { provider: 'paymob', eventId: 'evt_1' } });
    expect(stored.type).toBe('payment.succeeded'); expect(stored.status).toBe('RECEIVED');
    // a second identical delivery is acknowledged but not stored twice
    const again = await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').set('x-webhook-signature', sign(body)).send(body).expect(201);
    expect(again.body.duplicate).toBe(true);
    expect(await prisma.webhookEvent.count({ where: { provider: 'paymob', eventId: 'evt_1' } })).toBe(1);
    // a signed delivery with no event id is refused
    const noId = JSON.stringify({ type: 'payment.succeeded' });
    await http.post(`${api}/webhooks/paymob`).set('Content-Type', 'application/json').set('x-webhook-signature', sign(noId)).send(noId).expect(400);
  });

  it('the delivery log is staff-only', async () => {
    process.env.WEBHOOK_SECRET = SECRET;
    const customer = await mk('wh-c@t.com');
    const admin = await mk('wh-a@t.com', 'ADMIN');
    await http.get(`${api}/admin/webhooks`).expect(401);
    await http.get(`${api}/admin/webhooks`).set(customer.h).expect(403);
    const list = await http.get(`${api}/admin/webhooks`).set(admin.h).expect(200);
    expect(list.body.length).toBe(1);
    expect(list.body[0].provider).toBe('paymob');
    const filtered = await http.get(`${api}/admin/webhooks?provider=fawry`).set(admin.h).expect(200);
    expect(filtered.body.length).toBe(0);
  });
});
