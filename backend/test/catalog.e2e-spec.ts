import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Catalog (phase 4)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  let admin: any, sellerA: any, sellerB: any, customer: any, catId: string, brandId: string;

  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  // Approved seller: same state the phase 3 approval flow produces.
  const mkSeller = async (email: string, slug: string, approved = true) => {
    const u = await mk(email, approved ? 'SELLER' : undefined);
    await prisma.seller.create({ data: { userId: u.id, businessName: slug, status: approved ? 'APPROVED' : 'PENDING', store: { create: { name: slug, slug } } } });
    return u;
  };
  const body = (slug: string, sku: string, extra: any = {}) => ({
    name: 'Phone ' + slug, slug, description: 'd', categoryId: catId, brandId,
    images: [{ url: 'https://images.unsplash.com/photo-1', alt: 'phone', credit: 'Photo by X on Unsplash' }],
    variants: [{ sku, name: 'Black', price: 1999.5, attributes: { color: 'Black' }, initialStock: 5 }],
    ...extra,
  });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma);
    await seedRbac();
    await prisma.payment.deleteMany(); await prisma.orderItem.deleteMany(); await prisma.order.deleteMany(); await prisma.product.deleteMany(); await prisma.brand.deleteMany(); await prisma.category.deleteMany(); // suites share one DB: start clean
    admin = await mk('cadmin@t.com', 'ADMIN'); customer = await mk('ccust@t.com');
    sellerA = await mkSeller('sa@t.com', 'store-a'); sellerB = await mkSeller('sb@t.com', 'store-b');
    const c = await http.post(`${api}/admin/categories`).set(admin.h).send({ name: 'Electronics', nameAr: 'إلكترونيات', slug: 'electronics', imageUrl: 'https://images.unsplash.com/x', imageCredit: 'Unsplash' }).expect(201);
    catId = c.body.id;
    const b = await http.post(`${api}/admin/brands`).set(admin.h).send({ name: 'Acme', slug: 'acme' }).expect(201);
    brandId = b.body.id;
  });
  afterAll(async () => { await app.close(); });

  it('category tree is public; only moderators can add; slug unique; parent checked', async () => {
    await http.post(`${api}/admin/categories`).set(customer.h).send({ name: 'Hack', slug: 'hack' }).expect(403);
    await http.post(`${api}/admin/categories`).set(admin.h).send({ name: 'Phones', slug: 'phones', parentId: catId }).expect(201);
    await http.post(`${api}/admin/categories`).set(admin.h).send({ name: 'Dup', slug: 'phones' }).expect(409);
    await http.post(`${api}/admin/categories`).set(admin.h).send({ name: 'Orphan', slug: 'orphan', parentId: 'nope' }).expect(400);
    const tree = (await http.get(`${api}/categories`)).body;
    expect(tree[0].slug).toBe('electronics'); expect(tree[0].children.map((c: any) => c.slug)).toEqual(['phones']);
  });

  it('only approved sellers with the permission can create products', async () => {
    await http.post(`${api}/seller/products`).set(customer.h).send(body('p0', 'SKU0')).expect(403);
    const pending = await mkSeller('sp@t.com', 'store-p', false);
    await http.post(`${api}/seller/products`).set(pending.h).send(body('p0', 'SKU0')).expect(403);
    await http.post(`${api}/seller/products`).send(body('p0', 'SKU0')).expect(401);
  });

  it('creates product with images, variants, inventory and an INITIAL movement', async () => {
    const r = await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-1', 'SKU1')).expect(201);
    expect(r.body.status).toBe('DRAFT'); expect(r.body.variants[0].inventory.quantity).toBe(5);
    expect(r.body.images[0].credit).toMatch(/Unsplash/);
    const mv = await prisma.inventoryMovement.findMany({ where: { variantId: r.body.variants[0].id } });
    expect(mv.map((m) => [m.reason, m.delta])).toEqual([['INITIAL', 5]]);
  });

  it('validation: duplicate slug/SKU, bad price, missing image credit, no variants', async () => {
    await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-1', 'SKU9')).expect(409);
    await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-x', 'SKU1')).expect(409);
    await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-y', 'SKUY', { variants: [{ sku: 'SKUY', name: 'a', price: -5 }] })).expect(400);
    await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-z', 'SKUZ', { images: [{ url: 'https://x.com/a.jpg' }] })).expect(400);
    await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-w', 'SKUW', { variants: [] })).expect(400);
  });

  it('moderation flow: draft is hidden, submit, admin approves, then public', async () => {
    const p = (await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-2', 'SKU2')).expect(201)).body;
    await http.get(`${api}/products/phone-2`).expect(404);
    await http.patch(`${api}/admin/products/${p.id}/approve`).set(admin.h).expect(400); // not submitted
    await http.post(`${api}/seller/products/${p.id}/submit`).set(sellerA.h).expect(201);
    await http.patch(`${api}/admin/products/${p.id}/approve`).set(sellerA.h).expect(403);
    await http.patch(`${api}/admin/products/${p.id}/approve`).set(admin.h).expect(200);
    const pub = await http.get(`${api}/products/phone-2`).expect(200);
    expect(pub.body.variants[0].sku).toBe('SKU2');
    const list = (await http.get(`${api}/products`)).body;
    expect(list.items.map((i: any) => i.slug)).toContain('phone-2');
    expect(list.items.map((i: any) => i.slug)).not.toContain('phone-1');
  });

  it('editing an approved product sends it back to review (hidden again)', async () => {
    const p = await prisma.product.findUniqueOrThrow({ where: { slug: 'phone-2' } });
    await http.patch(`${api}/seller/products/${p.id}`).set(sellerA.h).send({ name: 'Phone 2 Pro' }).expect(200);
    await http.get(`${api}/products/phone-2`).expect(404);
  });

  it('rejection stores the reason; resubmit clears it', async () => {
    const p = (await http.post(`${api}/seller/products`).set(sellerA.h).send(body('phone-3', 'SKU3')).expect(201)).body;
    await http.post(`${api}/seller/products/${p.id}/submit`).set(sellerA.h).expect(201);
    const rj = await http.patch(`${api}/admin/products/${p.id}/reject`).set(admin.h).send({ reason: 'Blurry photo' }).expect(200);
    expect(rj.body.status).toBe('REJECTED'); expect(rj.body.rejectionReason).toBe('Blurry photo');
    const again = await http.post(`${api}/seller/products/${p.id}/submit`).set(sellerA.h).expect(201);
    expect(again.body.rejectionReason).toBeNull();
  });

  it('seller data isolation: seller B cannot touch or see seller A products/stock', async () => {
    const p = await prisma.product.findUniqueOrThrow({ where: { slug: 'phone-1' }, include: { variants: true } });
    await http.patch(`${api}/seller/products/${p.id}`).set(sellerB.h).send({ name: 'stolen' }).expect(404);
    await http.delete(`${api}/seller/products/${p.id}`).set(sellerB.h).expect(404);
    await http.post(`${api}/seller/products/${p.id}/submit`).set(sellerB.h).expect(404);
    await http.post(`${api}/seller/variants/${p.variants[0].id}/stock`).set(sellerB.h).send({ delta: 100, reason: 'hack' }).expect(404);
    expect((await http.get(`${api}/seller/products`).set(sellerB.h)).body).toEqual([]);
    expect((await http.get(`${api}/seller/products`).set(sellerA.h)).body.length).toBeGreaterThan(1);
  });

  it('stock: restock and adjust record movements; cannot go below zero', async () => {
    const v = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'SKU1' } });
    const up = await http.post(`${api}/seller/variants/${v.id}/stock`).set(sellerA.h).send({ delta: 3, reason: 'new delivery' }).expect(201);
    expect(up.body.quantity).toBe(8);
    await http.post(`${api}/seller/variants/${v.id}/stock`).set(sellerA.h).send({ delta: -100, reason: 'oops' }).expect(400);
    expect((await prisma.inventory.findUniqueOrThrow({ where: { variantId: v.id } })).quantity).toBe(8);
    const mv = await prisma.inventoryMovement.findMany({ where: { variantId: v.id }, orderBy: { createdAt: 'asc' } });
    expect(mv.map((m) => m.reason)).toEqual(['INITIAL', 'RESTOCK']);
  });

  it('concurrency: 12 parallel -1 requests on stock 5 -> exactly 5 succeed, stock ends at 0 (no overselling)', async () => {
    const v = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'SKU3' } });
    const res = await Promise.all(Array.from({ length: 12 }, () => http.post(`${api}/seller/variants/${v.id}/stock`).set(sellerA.h).send({ delta: -1, reason: 'sold offline' })));
    expect(res.filter((r: any) => r.status === 201).length).toBe(5);
    expect(res.filter((r: any) => r.status === 400).length).toBe(7);
    expect((await prisma.inventory.findUniqueOrThrow({ where: { variantId: v.id } })).quantity).toBe(0);
  });

  it('cannot reduce stock below reserved quantity', async () => {
    const v = await prisma.productVariant.findUniqueOrThrow({ where: { sku: 'SKU1' } });
    await prisma.inventory.update({ where: { variantId: v.id }, data: { reserved: 6 } });
    await http.post(`${api}/seller/variants/${v.id}/stock`).set(sellerA.h).send({ delta: -3, reason: 'adjust' }).expect(400); // 8-3=5 < 6
    await http.post(`${api}/seller/variants/${v.id}/stock`).set(sellerA.h).send({ delta: -2, reason: 'adjust' }).expect(201); // 6 >= 6
  });

  it('soft delete hides product but keeps the row; pagination and category filter work', async () => {
    const p = await prisma.product.findUniqueOrThrow({ where: { slug: 'phone-3' } });
    await http.delete(`${api}/seller/products/${p.id}`).set(sellerA.h).expect(200);
    expect(await prisma.product.findUnique({ where: { id: p.id } })).not.toBeNull();
    expect((await http.get(`${api}/seller/products`).set(sellerA.h)).body.map((x: any) => x.slug)).not.toContain('phone-3');
    const pg = (await http.get(`${api}/products?category=electronics&limit=1&page=1`)).body;
    expect(pg.pageSize).toBe(1); expect(pg.items.length).toBeLessThanOrEqual(1);
    expect((await http.get(`${api}/products?category=nonexistent`)).body.total).toBe(0);
  });
});

describe('Search (phase 5)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any; const api = '/api';
  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await seedRbac();
    await prisma.payment.deleteMany(); await prisma.orderItem.deleteMany(); await prisma.order.deleteMany(); await prisma.product.deleteMany(); await prisma.brand.deleteMany(); await prisma.category.deleteMany(); // suites share one DB: start clean
    const u = await prisma.user.create({ data: { email: 'srch@t.com', passwordHash: 'x', fullName: 'S' } });
    const seller = await prisma.seller.create({ data: { userId: u.id, businessName: 's', status: 'APPROVED', store: { create: { name: 's', slug: 'srch-store' } } } });
    const cat = await prisma.category.create({ data: { name: 'Gadgets', nameAr: 'إلكترونيات', slug: 'gadgets' } });
    const brand = await prisma.brand.create({ data: { name: 'Sonic', slug: 'sonic' } });
    const mk = async (name: string, slug: string, price: number, stock: number, status: any = 'APPROVED', desc = '') =>
      prisma.product.create({ data: { sellerId: seller.id, categoryId: cat.id, brandId: slug.startsWith('h') ? brand.id : null, name, slug, description: desc, status,
        variants: { create: [{ sku: 'SK-' + slug, name: 'v', price, inventory: { create: { quantity: stock } } }] } } });
    await mk('سماعات لاسلكية', 'h1', 500, 5);
    await mk('Headphones Pro', 'h2', 1500, 0);
    await mk('Phone case', 'c1', 100, 9, 'APPROVED', 'for the أحدث phone');
    await mk('Hidden draft headphones', 'd1', 50, 5, 'DRAFT');
  });
  afterAll(async () => { await app.close(); });
  const names = (r: any) => r.body.items.map((i: any) => i.slug);

  it('full text search is case-insensitive and never shows unapproved products', async () => {
    expect(names(await http.get(`${api}/products?q=HEADPHONES`).expect(200))).toEqual(['h2']);
  });
  it('Arabic normalisation: ة/ه, أ/ا and diacritics match; category Arabic name matches', async () => {
    expect(names(await http.get(`${api}/products`).query({ q: 'سماعَات' }))).toEqual(['h1']);
    expect((await http.get(`${api}/products`).query({ q: 'الكترونيات' })).body.total).toBe(3); // إ and ا are equivalent
    expect((await http.get(`${api}/products`).query({ q: 'إلكترونيات' })).body.total).toBe(3);
    expect(names(await http.get(`${api}/products`).query({ q: 'احدث' }))).toEqual(['c1']);
  });
  it('price range, brand, in-stock filters and sorting', async () => {
    expect(names(await http.get(`${api}/products?minPrice=200&maxPrice=1000`))).toEqual(['h1']);
    expect(names(await http.get(`${api}/products?brand=sonic&sort=price_desc`))).toEqual(['h2', 'h1']);
    expect(names(await http.get(`${api}/products?inStock=true&sort=price_asc`))).toEqual(['c1', 'h1']);
  });
  it('pagination reports the total; facets and suggestions work', async () => {
    const r = await http.get(`${api}/products?limit=1&page=2&sort=price_asc`).expect(200);
    expect(r.body.total).toBe(3); expect(names(r)).toEqual(['h1']);
    const f = (await http.get(`${api}/search/facets`).expect(200)).body;
    expect(f.brands.map((b: any) => b.slug)).toEqual(['sonic']); expect(Number(f.minPrice)).toBe(100); expect(Number(f.maxPrice)).toBe(1500);
    expect((await http.get(`${api}/search/suggest?q=head`).expect(200)).body.suggestions.map((s: any) => s.slug)).toEqual(['h2']);
    expect((await http.get(`${api}/search/suggest?q=h`)).body.suggestions).toEqual([]);
  });
  it('SQL injection attempt in q is just text', async () => {
    const r = await http.get(`${api}/products`).query({ q: "'; DROP TABLE products; --" }).expect(200);
    expect(r.body.total).toBe(0); expect((await http.get(`${api}/products`)).body.total).toBe(3);
  });
  it('public stores list and storefront: approved sellers only, approved products counted', async () => {
    const list = (await http.get(`${api}/stores`).expect(200)).body;
    const s = list.find((x: any) => x.slug === 'srch-store');
    expect(s).toBeTruthy(); expect(s.products).toBe(3); // d1 draft excluded
    const one = (await http.get(`${api}/stores/srch-store`).expect(200)).body;
    expect(one.store.slug).toBe('srch-store');
    expect(one.products.map((p: any) => p.slug).sort()).toEqual(['c1', 'h1', 'h2']);
    await http.get(`${api}/stores/nope`).expect(404);
  });
  it('brands carry approved-product counts', async () => {
    const brands = (await http.get(`${api}/brands`).expect(200)).body;
    expect(brands.find((b: any) => b.slug === 'sonic').products).toBe(2); // h1, h2; draft d1 excluded
  });
});
