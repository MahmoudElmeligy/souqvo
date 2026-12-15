import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Platform content: banners, campaigns, pages, settings (phase 29)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  let admin: any, buyer: any;
  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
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
    admin = await mk('p-admin@t.com', 'ADMIN');
    buyer = await mk('p-buyer@t.com');
  });
  afterAll(async () => { await app.close(); });

  it('admin creates a banner; the storefront only sees active ones inside their window', async () => {
    const created = await http.post(`${api}/admin/banners`).set(admin.h)
      .send({ title: 'Banner A', position: 'HOME_STRIP', sortOrder: 1 }).expect(201);
    const hidden = await http.post(`${api}/admin/banners`).set(admin.h)
      .send({ title: 'Banner B', isActive: false }).expect(201);
    const future = await http.post(`${api}/admin/banners`).set(admin.h)
      .send({ title: 'Banner C', startsAt: new Date(Date.now() + 86400000).toISOString() }).expect(201);

    const pub = (await http.get(`${api}/banners`).expect(200)).body as any[];
    const titles = pub.map((b) => b.title);
    expect(titles).toContain('Banner A');
    expect(titles).not.toContain('Banner B');
    expect(titles).not.toContain('Banner C');

    const all = (await http.get(`${api}/admin/banners`).set(admin.h).expect(200)).body as any[];
    expect(all.length).toBeGreaterThanOrEqual(3);
    expect(all.map((b) => b.id)).toContain(hidden.body.id);
    expect(all.map((b) => b.id)).toContain(future.body.id);

    await http.patch(`${api}/admin/banners/${created.body.id}`).set(admin.h).send({ isActive: false }).expect(200);
    const after = (await http.get(`${api}/banners`).expect(200)).body as any[];
    expect(after.map((b) => b.title)).not.toContain('Banner A');
    await http.delete(`${api}/admin/banners/${created.body.id}`).set(admin.h).expect(200);
  });

  it('campaigns: created by admin, listed publicly, removed on delete', async () => {
    const c = await http.post(`${api}/admin/campaigns`).set(admin.h)
      .send({ slug: 'test-campaign', title: 'حملة اختبار', badgeText: 'خصم 10%' }).expect(201);
    const pub = (await http.get(`${api}/campaigns`).expect(200)).body as any[];
    expect(pub.map((x) => x.slug)).toContain('test-campaign');
    await http.delete(`${api}/admin/campaigns/${c.body.id}`).set(admin.h).expect(200);
    const after = (await http.get(`${api}/campaigns`).expect(200)).body as any[];
    expect(after.map((x) => x.slug)).not.toContain('test-campaign');
  });

  it('pages: draft pages are 404 publicly until published', async () => {
    const p = await http.post(`${api}/admin/pages`).set(admin.h)
      .send({ slug: 'test-page', title: 'صفحة اختبار', body: 'محتوى', isPublished: false }).expect(201);
    await http.get(`${api}/pages/test-page`).expect(404);
    await http.patch(`${api}/admin/pages/${p.body.id}`).set(admin.h).send({ isPublished: true }).expect(200);
    const pub = (await http.get(`${api}/pages/test-page`).expect(200)).body;
    expect(pub.title).toBe('صفحة اختبار');
    await http.delete(`${api}/admin/pages/${p.body.id}`).set(admin.h).expect(200);
    await http.get(`${api}/pages/test-page`).expect(404);
  });

  it('settings: admin saves values; only the public keys are exposed', async () => {
    await http.patch(`${api}/admin/settings`).set(admin.h)
      .send({ values: { announcement: 'إعلان جديد', internalNote: 'secret' } }).expect(200);
    const pub = (await http.get(`${api}/settings`).expect(200)).body;
    expect(pub.announcement).toBe('إعلان جديد');
    expect(pub.internalNote).toBeUndefined();
  });

  it('a customer cannot manage platform content', async () => {
    await http.post(`${api}/admin/banners`).set(buyer.h).send({ title: 'nope' }).expect(403);
    await http.get(`${api}/admin/pages`).set(buyer.h).expect(403);
    await http.patch(`${api}/admin/settings`).set(buyer.h).send({ values: { announcement: 'x' } }).expect(403);
  });

  it('anonymous callers cannot read admin content endpoints', async () => {
    await http.get(`${api}/admin/banners`).expect(401);
    await http.get(`${api}/admin/settings`).expect(401);
  });
});
