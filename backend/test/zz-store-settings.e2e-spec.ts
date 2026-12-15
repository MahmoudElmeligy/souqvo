import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Seller store settings after registration (phase 30)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  let sellerA: any, sellerB: any, buyer: any, admin: any;

  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  const openStore = async (u: any, slug: string) => {
    const r = await http.post(`${api}/sellers/register`).set(u.h)
      .send({ businessName: 'Biz ' + slug, storeName: 'Store ' + slug, slug, description: 'first' }).expect(201);
    const seller = await prisma.seller.findUniqueOrThrow({ where: { userId: u.id } });
    await prisma.seller.update({ where: { id: seller.id }, data: { status: 'APPROVED' } });
    const role = await prisma.role.findUniqueOrThrow({ where: { name: 'SELLER' } });
    await prisma.userRole.create({ data: { userId: u.id, roleId: role.id } }).catch(() => null);
    return r.body;
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma);
    await seedRbac();
    sellerA = await mk('st-a@t.com'); sellerB = await mk('st-b@t.com'); buyer = await mk('st-buyer@t.com'); admin = await mk('st-admin@t.com', 'ADMIN');
    await openStore(sellerA, 'store-a'); await openStore(sellerB, 'store-b');
  });
  afterAll(async () => {
    // Leave the shared test database as we found it so later suites see no extra stores.
    const emails = ['st-a@t.com', 'st-b@t.com', 'st-buyer@t.com', 'st-admin@t.com'];
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, include: { seller: true } });
    for (const u of users) {
      if (u.seller) { await prisma.store.deleteMany({ where: { sellerId: u.seller.id } }); await prisma.seller.delete({ where: { id: u.seller.id } }).catch(() => null); }
      await prisma.userRole.deleteMany({ where: { userId: u.id } });
      await prisma.user.delete({ where: { id: u.id } }).catch(() => null);
    }
    await app.close();
  });

  it('the seller reads their own store', async () => {
    const r = await http.get(`${api}/seller/store`).set(sellerA.h).expect(200);
    expect(r.body.slug).toBe('store-a');
    expect(r.body.description).toBe('first');
  });

  it('the seller updates name, description and branding', async () => {
    const r = await http.patch(`${api}/seller/store`).set(sellerA.h)
      .send({ name: 'متجر أ', description: 'وصف جديد', logoUrl: 'https://example.com/logo.png', bannerUrl: 'https://example.com/banner.png', themeColor: '#0ea5e9' }).expect(200);
    expect(r.body.name).toBe('متجر أ');
    expect(r.body.themeColor).toBe('#0ea5e9');
    const pub = await http.get(`${api}/stores/store-a`).expect(200);
    expect(pub.body.store.description).toBe('وصف جديد');
    expect(pub.body.store.bannerUrl).toBe('https://example.com/banner.png');
  });

  it('rejects a slug that another store already uses, and allows a free one', async () => {
    await http.patch(`${api}/seller/store`).set(sellerA.h).send({ slug: 'store-b' }).expect(409);
    const r = await http.patch(`${api}/seller/store`).set(sellerA.h).send({ slug: 'store-a-new' }).expect(200);
    expect(r.body.slug).toBe('store-a-new');
    await http.get(`${api}/stores/store-a-new`).expect(200);
    await http.get(`${api}/stores/store-a`).expect(404);
  });

  it('validates branding input', async () => {
    await http.patch(`${api}/seller/store`).set(sellerA.h).send({ themeColor: 'orange' }).expect(400);
    await http.patch(`${api}/seller/store`).set(sellerA.h).send({ logoUrl: 'not-a-url' }).expect(400);
    await http.patch(`${api}/seller/store`).set(sellerA.h).send({ slug: 'Bad Slug' }).expect(400);
  });

  it('a customer cannot read or change a store', async () => {
    await http.get(`${api}/seller/store`).set(buyer.h).expect(403);
    await http.patch(`${api}/seller/store`).set(buyer.h).send({ name: 'x' }).expect(403);
  });

  it('one seller cannot touch another store', async () => {
    await http.patch(`${api}/seller/store`).set(sellerB.h).send({ name: 'B store' }).expect(200);
    const a = await prisma.store.findUniqueOrThrow({ where: { slug: 'store-a-new' } });
    expect(a.name).toBe('متجر أ');
  });

  it('the admin sees the change in the audit log', async () => {
    const r = await http.get(`${api}/admin/audit-logs`).set(admin.h).expect(200);
    const rows = Array.isArray(r.body) ? r.body : r.body.items ?? [];
    expect(rows.some((x: any) => String(x.action).includes('store.settings.update'))).toBe(true);
  });
});
