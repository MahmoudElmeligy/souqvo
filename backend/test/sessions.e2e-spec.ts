import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Sessions: list and revoke (phase 38)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';

  const signIn = (email: string, ua = 'device-a') =>
    http.post(`${api}/auth/login`).set('User-Agent', ua).send({ email, password: pw });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma); await seedRbac();
    await http.post(`${api}/auth/register`).send({ email: 'ses@t.com', password: pw, fullName: 'Ses' }).expect(201);
  });
  afterAll(async () => { await app.close(); });

  it('lists one entry per signed-in device, marking the caller as current', async () => {
    const a = (await signIn('ses@t.com', 'laptop')).body;
    const b = (await signIn('ses@t.com', 'phone')).body;
    const list = await http.get(`${api}/auth/sessions`).set('Authorization', `Bearer ${a.accessToken}`).expect(200);
    expect(list.body.length).toBe(2);
    expect(list.body.filter((s: any) => s.current).length).toBe(1);
    const current = list.body.find((s: any) => s.current);
    expect(current.userAgent).toBe('laptop');
    const other = list.body.find((s: any) => !s.current);
    expect(other.userAgent).toBe('phone');
    // the other session still works
    await http.post(`${api}/auth/refresh`).send({ refreshToken: b.refreshToken }).expect(200);
  });

  it('revoking a session kills that device and leaves the caller signed in', async () => {
    const a = (await signIn('ses@t.com', 'laptop-2')).body;
    const b = (await signIn('ses@t.com', 'phone-2')).body;
    const list = (await http.get(`${api}/auth/sessions`).set('Authorization', `Bearer ${a.accessToken}`)).body;
    const target = list.find((s: any) => s.userAgent === 'phone-2');
    await http.delete(`${api}/auth/sessions/${target.id}`).set('Authorization', `Bearer ${a.accessToken}`).expect(200);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: b.refreshToken }).expect(401);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: a.refreshToken }).expect(200);
    const after = (await http.get(`${api}/auth/sessions`).set('Authorization', `Bearer ${a.accessToken}`)).body;
    expect(after.some((s: any) => s.userAgent === 'phone-2')).toBe(false);
  });

  it('a stranger cannot revoke a session they do not own', async () => {
    await http.post(`${api}/auth/register`).send({ email: 'stranger@t.com', password: pw, fullName: 'Stranger' }).expect(201);
    const mine = (await signIn('ses@t.com', 'mine')).body;
    const theirs = (await signIn('stranger@t.com', 'theirs')).body;
    const list = (await http.get(`${api}/auth/sessions`).set('Authorization', `Bearer ${mine.accessToken}`)).body;
    await http.delete(`${api}/auth/sessions/${list[0].id}`).set('Authorization', `Bearer ${theirs.accessToken}`).expect(404);
    // the victim session is untouched
    await http.post(`${api}/auth/refresh`).send({ refreshToken: mine.refreshToken }).expect(200);
  });

  it('"sign out everywhere else" keeps the current device and revokes the rest', async () => {
    const keep = (await signIn('ses@t.com', 'keep-me')).body;
    const drop = (await signIn('ses@t.com', 'drop-me')).body;
    const res = await http.delete(`${api}/auth/sessions`).set('Authorization', `Bearer ${keep.accessToken}`).expect(200);
    expect(res.body.revoked).toBeGreaterThan(0);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: drop.refreshToken }).expect(401);
    await http.post(`${api}/auth/refresh`).send({ refreshToken: keep.refreshToken }).expect(200);
    const list = (await http.get(`${api}/auth/sessions`).set('Authorization', `Bearer ${keep.accessToken}`)).body;
    expect(list.length).toBe(1);
    expect(list[0].current).toBe(true);
  });

  it('guests cannot list sessions and revocations are audited', async () => {
    await http.get(`${api}/auth/sessions`).expect(401);
    expect(await prisma.auditLog.count({ where: { action: 'auth.session_revoked' } })).toBeGreaterThan(0);
    expect(await prisma.auditLog.count({ where: { action: 'auth.sessions_revoked_all' } })).toBeGreaterThan(0);
  });
});
