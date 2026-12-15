import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Users & Sellers (phase 3)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'User ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma);
    await seedRbac();
  });
  afterAll(async () => { await app.close(); });

  it('profile: update name/phone/bio/language, and validates language', async () => {
    const u = await mk('p1@t.com');
    const r = await http.put(`${api}/users/me/profile`).set(u.h).send({ fullName: 'Ali Hassan', bio: 'hi', language: 'en' }).expect(200);
    expect(r.body.fullName).toBe('Ali Hassan'); expect(r.body.profile.language).toBe('en');
    await http.put(`${api}/users/me/profile`).set(u.h).send({ language: 'fr' }).expect(400);
    await http.get(`${api}/users/me/profile`).expect(401);
  });

  it('addresses: first is default, new default replaces it, cannot delete others', async () => {
    const a = await mk('a1@t.com'); const b = await mk('a2@t.com');
    const addr = { fullName: 'A', phone: '01000000000', governorate: 'Giza', city: 'Dokki', street: '1 Nile St' };
    const x = await http.post(`${api}/users/me/addresses`).set(a.h).send(addr).expect(201);
    expect(x.body.isDefault).toBe(true);
    const y = await http.post(`${api}/users/me/addresses`).set(a.h).send({ ...addr, isDefault: true }).expect(201);
    const list = (await http.get(`${api}/users/me/addresses`).set(a.h)).body;
    expect(list.filter((z: any) => z.isDefault).map((z: any) => z.id)).toEqual([y.body.id]);
    await http.delete(`${api}/users/me/addresses/${x.body.id}`).set(b.h).expect(404);
    await http.delete(`${api}/users/me/addresses/${x.body.id}`).set(a.h).expect(200);
  });

  it('seller flow: apply -> docs -> admin verifies -> approve gives SELLER role', async () => {
    const admin = await mk('adm@t.com', 'ADMIN'); const s = await mk('s1@t.com');
    const reg = await http.post(`${api}/sellers/register`).set(s.h).send({ businessName: 'Cairo Gadgets', storeName: 'Cairo Gadgets', slug: 'cairo-gadgets' }).expect(201);
    expect(reg.body.status).toBe('PENDING'); expect(reg.body.store.slug).toBe('cairo-gadgets');
    expect(Number(reg.body.commissionRate)).toBe(10);
    await http.post(`${api}/sellers/register`).set(s.h).send({ businessName: 'x2', storeName: 'x2', slug: 'x2' }).expect(409);
    // approve without docs fails
    await http.patch(`${api}/admin/sellers/${reg.body.id}/approve`).set(admin.h).expect(400);
    const doc = await http.post(`${api}/sellers/me/documents`).set(s.h).send({ type: 'TAX_CARD', fileUrl: 'https://example.com/tax.pdf' }).expect(201);
    await http.patch(`${api}/admin/sellers/${reg.body.id}/approve`).set(admin.h).expect(400); // unverified doc
    await http.patch(`${api}/admin/sellers/${reg.body.id}/documents/${doc.body.id}/verify`).set(admin.h).expect(200);
    const ok = await http.patch(`${api}/admin/sellers/${reg.body.id}/approve`).set(admin.h).expect(200);
    expect(ok.body.status).toBe('APPROVED');
    const me = await http.get(`${api}/auth/me`).set(s.h).expect(200);
    expect(me.body.roles).toContain('SELLER');
  });

  it('store slug must be unique and well formed', async () => {
    const s = await mk('s2@t.com');
    await http.post(`${api}/sellers/register`).set(s.h).send({ businessName: 'Dup', storeName: 'Dup', slug: 'cairo-gadgets' }).expect(409);
    await http.post(`${api}/sellers/register`).set(s.h).send({ businessName: 'Bad', storeName: 'Bad', slug: 'Bad Slug!' }).expect(400);
  });

  it('non-admins cannot approve, list or change commission', async () => {
    const s = await mk('s3@t.com'); const c = await mk('c3@t.com');
    const reg = await http.post(`${api}/sellers/register`).set(s.h).send({ businessName: 'S3', storeName: 'S3', slug: 's3-store' }).expect(201);
    await http.patch(`${api}/admin/sellers/${reg.body.id}/approve`).set(s.h).expect(403); // seller approving themself
    await http.get(`${api}/admin/sellers`).set(c.h).expect(403);
    await http.patch(`${api}/admin/sellers/${reg.body.id}/commission`).set(s.h).send({ rate: 0 }).expect(403);
  });

  it('commission: only finance can set it, range 0-100; reject removes SELLER role', async () => {
    const fin = await mk('fin@t.com', 'FINANCE_MANAGER'); const admin = await mk('adm2@t.com', 'ADMIN');
    const s = await mk('s4@t.com');
    const reg = await http.post(`${api}/sellers/register`).set(s.h).send({ businessName: 'S4', storeName: 'S4', slug: 's4-store' }).expect(201);
    await http.patch(`${api}/admin/sellers/${reg.body.id}/commission`).set(admin.h).send({ rate: 5 }).expect(403);
    await http.patch(`${api}/admin/sellers/${reg.body.id}/commission`).set(fin.h).send({ rate: 150 }).expect(400);
    const r = await http.patch(`${api}/admin/sellers/${reg.body.id}/commission`).set(fin.h).send({ rate: 7.5 }).expect(200);
    expect(Number(r.body.commissionRate)).toBe(7.5);
    const rej = await http.patch(`${api}/admin/sellers/${reg.body.id}/reject`).set(admin.h).send({ reason: 'Documents unclear' }).expect(200);
    expect(rej.body.status).toBe('REJECTED');
    const me = await http.get(`${api}/auth/me`).set(s.h).expect(200);
    expect(me.body.roles).not.toContain('SELLER');
  });

  it('seller data isolation: a seller only sees their own record', async () => {
    const a = await mk('iso1@t.com'); const b = await mk('iso2@t.com');
    await http.post(`${api}/sellers/register`).set(a.h).send({ businessName: 'IsoA', storeName: 'IsoA', slug: 'iso-a' }).expect(201);
    await http.post(`${api}/sellers/register`).set(b.h).send({ businessName: 'IsoB', storeName: 'IsoB', slug: 'iso-b' }).expect(201);
    expect((await http.get(`${api}/sellers/me`).set(a.h)).body.businessName).toBe('IsoA');
    expect((await http.get(`${api}/sellers/me`).set(b.h)).body.businessName).toBe('IsoB');
    const nonSeller = await mk('iso3@t.com');
    await http.get(`${api}/sellers/me`).set(nonSeller.h).expect(404);
  });
});
