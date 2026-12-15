import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Security hardening: account lockout (phase 37)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma); await seedRbac();
  });
  afterAll(async () => { await app.close(); });

  const wrong = (email: string) => http.post(`${api}/auth/login`).send({ email, password: 'not-the-password' });

it('an unknown email is treated the same way and never reveals that it does not exist', async () => {
    const r = await wrong('nobody@t.com');
    expect(r.status).toBe(401);
    expect(r.body.message).toBe('Invalid credentials');
  });


  it('shuts the account out after repeated failures, even with the right password', async () => {
    const email = 'lock-me@t.com';
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'Lock Me' }).expect(201);
    for (let i = 0; i < 8; i++) await wrong(email).expect(401);
    await http.post(`${api}/auth/login`).send({ email, password: pw }).expect(429);
    // the lockout is written down for the audit trail
    const locked = await prisma.auditLog.count({ where: { action: 'auth.login_locked' } });
    expect(locked).toBeGreaterThan(0);
  });

  it('the lockout follows the email, not the caller: other accounts still sign in', async () => {
    const other = 'free-user@t.com';
    await http.post(`${api}/auth/register`).send({ email: other, password: pw, fullName: 'Free' }).expect(201);
    await http.post(`${api}/auth/login`).send({ email: other, password: pw }).expect(200);
  });

  it('failures older than the window do not count', async () => {
    const email = 'old-failures@t.com';
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'Old' }).expect(201);
    // the same shape of record a real failure leaves behind, aged out of the window
    const hourAgo = new Date(Date.now() - 60 * 60_000);
    for (let i = 0; i < 8; i++) {
      await prisma.auditLog.create({ data: { action: 'auth.login_failed', metadata: { email }, createdAt: hourAgo } });
    }
    await http.post(`${api}/auth/login`).send({ email, password: pw }).expect(200);
  });
});
