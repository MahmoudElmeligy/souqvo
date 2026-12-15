import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { MailService } from '../src/mail/mail.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Auth + RBAC (phase 2)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api';
  const pw = 'Passw0rdOK';
  const lastToken = (to: string) => {
    const m = [...MailService.sent].reverse().find((x) => x.to === to)!;
    return m.text.replace('token=', '');
  };
  const reg = (email: string) => http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'Test User' });
  const login = (email: string, password = pw) => http.post(`${api}/auth/login`).send({ email, password });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma);
    await seedRbac();
  });
  afterAll(async () => { await app.close(); });

  it('health is public and checks the DB', async () => {
    const r = await http.get(`${api}/health`).expect(200);
    expect(r.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('registers, hashes the password with argon2, assigns CUSTOMER', async () => {
    const r = await reg('a@test.com').expect(201);
    expect(r.body.passwordHash).toBeUndefined();
    const u = await prisma.user.findUnique({ where: { email: 'a@test.com' }, include: { roles: { include: { role: true } } } });
    expect(u!.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(u!.roles.map((x) => x.role.name)).toEqual(['CUSTOMER']);
  });

  it('rejects duplicate email, weak password, extra fields', async () => {
    await reg('a@test.com').expect(409);
    await http.post(`${api}/auth/register`).send({ email: 'w@test.com', password: 'short', fullName: 'W' }).expect(400);
    await http.post(`${api}/auth/register`).send({ email: 'x@test.com', password: pw, fullName: 'X', roles: ['ADMIN'] }).expect(400);
  });

  it('verifies email once only', async () => {
    const t = lastToken('a@test.com');
    await http.post(`${api}/auth/verify-email`).send({ token: t }).expect(200);
    expect((await prisma.user.findUnique({ where: { email: 'a@test.com' } }))!.emailVerified).toBe(true);
    await http.post(`${api}/auth/verify-email`).send({ token: t }).expect(400);
  });

  it('login fails the same way for wrong password and unknown email', async () => {
    const a = await login('a@test.com', 'WrongPass1').expect(401);
    const b = await login('nobody@test.com').expect(401);
    expect(a.body.message).toBe(b.body.message);
  });

  it('protects /auth/me and returns identity with a valid token', async () => {
    await http.get(`${api}/auth/me`).expect(401);
    await http.get(`${api}/auth/me`).set('Authorization', 'Bearer garbage').expect(401);
    const { body } = await login('a@test.com').expect(200);
    const me = await http.get(`${api}/auth/me`).set('Authorization', `Bearer ${body.accessToken}`).expect(200);
    expect(me.body.email).toBe('a@test.com'); expect(me.body.roles).toEqual(['CUSTOMER']); expect(me.body.emailVerified).toBe(true);
  });

  it('rotates refresh tokens and detects reuse (revokes whole family)', async () => {
    const { body: t1 } = await login('a@test.com');
    const r2 = await http.post(`${api}/auth/refresh`).send({ refreshToken: t1.refreshToken }).expect(200);
    expect(r2.body.refreshToken).not.toBe(t1.refreshToken);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: t1.refreshToken }).expect(401); // reuse
    await http.post(`${api}/auth/refresh`).send({ refreshToken: r2.body.refreshToken }).expect(401); // family revoked
    const log = await prisma.auditLog.findFirst({ where: { action: 'auth.refresh_reuse_detected' } });
    expect(log).toBeTruthy();
  });

  it('logout revokes the refresh token', async () => {
    const { body } = await login('a@test.com');
    await http.post(`${api}/auth/logout`).send({ refreshToken: body.refreshToken }).expect(200);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: body.refreshToken }).expect(401);
  });

  it('stores refresh tokens only as hashes', async () => {
    const { body } = await login('a@test.com');
    expect(await prisma.refreshToken.findFirst({ where: { tokenHash: body.refreshToken } })).toBeNull();
  });

  it('password reset: works once, kills old sessions, new password works', async () => {
    const { body: s } = await login('a@test.com');
    await http.post(`${api}/auth/forgot-password`).send({ email: 'a@test.com' }).expect(200);
    const unknown = await http.post(`${api}/auth/forgot-password`).send({ email: 'ghost@test.com' }).expect(200);
    expect(unknown.body).toEqual({ ok: true });
    const t = lastToken('a@test.com');
    await http.post(`${api}/auth/reset-password`).send({ token: t, password: 'NewPassw0rd' }).expect(200);
    await http.post(`${api}/auth/reset-password`).send({ token: t, password: 'Another1pass' }).expect(400);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: s.refreshToken }).expect(401);
    await login('a@test.com', pw).expect(401);
    await login('a@test.com', 'NewPassw0rd').expect(200);
  });

  it('RBAC: customer cannot list roles; admin can; revocation is immediate', async () => {
    await reg('admin@test.com'); await reg('cust@test.com');
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@test.com' } });
    const cust = await prisma.user.findUniqueOrThrow({ where: { email: 'cust@test.com' } });
    const superRole = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
    await prisma.userRole.create({ data: { userId: admin.id, roleId: superRole.id } });
    const ct = (await login('cust@test.com')).body.accessToken;
    const at = (await login('admin@test.com')).body.accessToken;
    await http.get(`${api}/roles`).set('Authorization', `Bearer ${ct}`).expect(403);
    const roles = await http.get(`${api}/roles`).set('Authorization', `Bearer ${at}`).expect(200);
    expect(roles.body.map((r: any) => r.name)).toEqual(expect.arrayContaining(['CUSTOMER', 'SELLER', 'ADMIN', 'SUPER_ADMIN']));
    // customer cannot self-promote
    await http.post(`${api}/users/${cust.id}/roles`).set('Authorization', `Bearer ${ct}`).send({ roleName: 'SUPER_ADMIN' }).expect(403);
    // admin assigns SUPPORT_AGENT, then it works
    await http.post(`${api}/users/${cust.id}/roles`).set('Authorization', `Bearer ${at}`).send({ roleName: 'SUPPORT_AGENT' }).expect(201);
    const me = await http.get(`${api}/auth/me`).set('Authorization', `Bearer ${ct}`).expect(200);
    expect(me.body.roles).toContain('SUPPORT_AGENT');
    // revoke: effect immediate with the SAME token
    await http.delete(`${api}/users/${cust.id}/roles/SUPPORT_AGENT`).set('Authorization', `Bearer ${at}`).expect(200);
    const me2 = await http.get(`${api}/auth/me`).set('Authorization', `Bearer ${ct}`).expect(200);
    expect(me2.body.roles).not.toContain('SUPPORT_AGENT');
    expect(await prisma.auditLog.count({ where: { action: 'rbac.assign_role' } })).toBe(1);
  });

  it('deactivated user is locked out immediately even with a valid token', async () => {
    const t = (await login('cust@test.com')).body.accessToken;
    await prisma.user.update({ where: { email: 'cust@test.com' }, data: { isActive: false } });
    await http.get(`${api}/auth/me`).set('Authorization', `Bearer ${t}`).expect(401);
    await login('cust@test.com').expect(401);
  });

  it('sets secure headers (helmet)', async () => {
    const r = await http.get(`${api}/health`);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-powered-by']).toBeUndefined();
  });

  it('audit log records register, login and failures', async () => {
    for (const a of ['auth.register', 'auth.login', 'auth.login_failed']) expect(await prisma.auditLog.count({ where: { action: a } })).toBeGreaterThan(0);
  });
});
