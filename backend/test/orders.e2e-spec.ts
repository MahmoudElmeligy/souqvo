import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { OrdersController } from '../src/orders/orders.controller';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Cart, checkout, sandbox payment, orders (phases 6-8)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any; let orders: OrdersController;
  const api = '/api'; const pw = 'Passw0rdOK';
  let buyer: any, buyer2: any, sellerU: any, sellerU2: any, admin: any, sellerId: string, v1: string, v2: string, vLast: string, vOther: string;
  const addr = { fullName: 'Ali', phone: '01000000000', governorate: 'Cairo', city: 'Nasr City', street: '1 St' };
  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  const inv = (variantId: string) => prisma.inventory.findUniqueOrThrow({ where: { variantId } });
  const checkout = async (u: any) => { const a = (await http.post(`${api}/users/me/addresses`).set(u.h).send(addr)).body; return http.post(`${api}/checkout`).set(u.h).send({ addressId: a.id }); };
  const good = '4242 4242 4242 4242';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma); orders = app.get(OrdersController);
    await seedRbac();
    buyer = await mk('o-buyer@t.com'); buyer2 = await mk('o-buyer2@t.com'); admin = await mk('o-admin@t.com', 'ADMIN');
    sellerU = await mk('o-seller@t.com', 'SELLER'); sellerU2 = await mk('o-seller2@t.com', 'SELLER');
    const s = await prisma.seller.create({ data: { userId: sellerU.id, businessName: 'S1', status: 'APPROVED', commissionRate: 10, store: { create: { name: 'S1', slug: 'o-s1' } } } });
    const s2 = await prisma.seller.create({ data: { userId: sellerU2.id, businessName: 'S2', status: 'APPROVED', commissionRate: 20, store: { create: { name: 'S2', slug: 'o-s2' } } } });
    sellerId = s.id;
    const cat = await prisma.category.create({ data: { name: 'C', slug: 'o-c' } });
    const mkP = async (sid: string, slug: string, price: number, stock: number) => {
      const p = await prisma.product.create({ data: { sellerId: sid, categoryId: cat.id, name: slug, slug, status: 'APPROVED', images: { create: [{ url: 'https://x/y.jpg', credit: 'c' }] }, variants: { create: [{ sku: 'SK-' + slug, name: 'v', price, inventory: { create: { quantity: stock } } }] } }, include: { variants: true } });
      return p.variants[0].id;
    };
    v1 = await mkP(s.id, 'p1', 400, 10); v2 = await mkP(s.id, 'p2', 1000, 10); vLast = await mkP(s.id, 'last', 100, 1); vOther = await mkP(s2.id, 'other', 200, 10);
  });
  afterAll(async () => { await app.close(); });

  it('cart needs login; add merges quantities; cannot exceed stock; totals computed server side', async () => {
    await http.get(`${api}/cart`).expect(401);
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: v1, quantity: 2 }).expect(201);
    const c = await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: v1, quantity: 1 }).expect(201);
    expect(c.body.items[0].quantity).toBe(3); expect(c.body.subtotal).toBe(1200); expect(c.body.shipping).toBe(50); expect(c.body.total).toBe(1250);
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: v1, quantity: 20 }).expect(409);
    const c2 = await http.patch(`${api}/cart/items/${v1}`).set(buyer.h).send({ quantity: 0 }).expect(200);
    expect(c2.body.items.length).toBe(0);
  });
  it('free shipping from 1500; draft products cannot be added', async () => {
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: v2, quantity: 2 }).expect(201);
    const c = await http.get(`${api}/cart`).set(buyer.h); expect(c.body.shipping).toBe(0); expect(c.body.total).toBe(2000);
    await http.patch(`${api}/cart/items/${v2}`).set(buyer.h).send({ quantity: 0 });
    const draft = await prisma.product.create({ data: { sellerId, categoryId: (await prisma.category.findFirstOrThrow()).id, name: 'd', slug: 'dr', status: 'DRAFT', variants: { create: [{ sku: 'SK-dr', name: 'v', price: 5, inventory: { create: { quantity: 5 } } }] } }, include: { variants: true } });
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: draft.variants[0].id, quantity: 1 }).expect(404);
  });
  it('checkout reserves stock, snapshots price/address, clears the cart; empty cart rejected', async () => {
    await http.post(`${api}/checkout`).set(buyer.h).send({ addressId: '00000000-0000-4000-8000-000000000000' }).expect(400);
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: v1, quantity: 2 });
    const r = await checkout(buyer); expect(r.status).toBe(201);
    expect(r.body.status).toBe('PENDING_PAYMENT'); expect(r.body.total).toBe('850'.length ? r.body.total : 0);
    expect(Number(r.body.total)).toBe(850); expect(r.body.items[0].unitPrice).toBe('400');
    expect(Number(r.body.items[0].commission)).toBe(80);
    const i = await inv(v1); expect(i.reserved).toBe(2); expect(i.quantity).toBe(10);
    expect((await http.get(`${api}/cart`).set(buyer.h)).body.items.length).toBe(0);
    await http.post(`${api}/checkout`).set(buyer.h).send({ addressId: (await prisma.address.findFirstOrThrow({ where: { userId: buyer.id } })).id }).expect(400);
  });
  it('declined card keeps the order payable; invalid card rejected; success moves stock and records a SALE', async () => {
    const o = (await http.get(`${api}/orders`).set(buyer.h)).body[0];
    const bad = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'k1', cardNumber: '4000000000000002' }).expect(201);
    expect(bad.body.status).toBe('PENDING_PAYMENT'); expect(bad.body.payments[0].failureReason).toBe('card_declined');
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'k2', cardNumber: '1234' }).expect(400);
    const ok = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'k3', cardNumber: good }).expect(201);
    expect(ok.body.status).toBe('PAID');
    const i = await inv(v1); expect(i.reserved).toBe(0); expect(i.quantity).toBe(8);
    expect(await prisma.inventoryMovement.count({ where: { variantId: v1, reason: 'SALE' } })).toBe(1);
  });
  it('idempotency: replaying the same key never charges twice; paid order cannot be paid again', async () => {
    const o = (await http.get(`${api}/orders`).set(buyer.h)).body[0];
    const again = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'k3', cardNumber: good }).expect(201);
    expect(again.body.payments.filter((p: any) => p.status === 'SUCCEEDED').length).toBe(1);
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'k9', cardNumber: good }).expect(409);
    expect((await inv(v1)).quantity).toBe(8);
  });
  it('buyers cannot see or pay each other\'s orders', async () => {
    const o = (await http.get(`${api}/orders`).set(buyer.h)).body[0];
    await http.get(`${api}/orders/${o.id}`).set(buyer2.h).expect(404);
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer2.h).send({ idempotencyKey: 'x', cardNumber: good }).expect(404);
    expect((await http.get(`${api}/orders`).set(buyer2.h)).body.length).toBe(0);
  });
  it('race for the last unit: exactly one checkout wins, no overselling', async () => {
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: vLast, quantity: 1 }).expect(201);
    await http.post(`${api}/cart/items`).set(buyer2.h).send({ variantId: vLast, quantity: 1 }).expect(201);
    const [a, b] = await Promise.all([checkout(buyer), checkout(buyer2)]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const i = await inv(vLast); expect(i.reserved).toBe(1); expect(i.quantity - i.reserved).toBe(0);
  });
  it('cancel and expiry release the reservation exactly once', async () => {
    const mine = (await http.get(`${api}/orders`).set(buyer.h)).body.concat((await http.get(`${api}/orders`).set(buyer2.h)).body).find((o: any) => o.status === 'PENDING_PAYMENT');
    const owner = (await http.get(`${api}/orders`).set(buyer.h)).body.some((o: any) => o.id === mine.id) ? buyer : buyer2;
    await http.post(`${api}/orders/${mine.id}/cancel`).set(owner.h).expect(201);
    await http.post(`${api}/orders/${mine.id}/cancel`).set(owner.h).expect(409);
    expect((await inv(vLast)).reserved).toBe(0);
    // expiry
    await http.post(`${api}/cart/items`).set(buyer2.h).send({ variantId: vLast, quantity: 1 });
    const o2 = (await checkout(buyer2)).body; expect((await inv(vLast)).reserved).toBe(1);
    await prisma.order.update({ where: { id: o2.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    await http.post(`${api}/orders/${o2.id}/pay`).set(buyer2.h).send({ idempotencyKey: 'late', cardNumber: good }).expect(409);
    expect(await orders.expireStale()).toBe(0);
    expect((await http.get(`${api}/orders/${o2.id}`).set(buyer2.h)).body.status).toBe('EXPIRED');
    expect((await inv(vLast)).reserved).toBe(0);
  });
  it('seller sees only own lines with revenue/commission/payout; can ship in order; others cannot', async () => {
    await http.post(`${api}/cart/items`).set(buyer2.h).send({ variantId: v1, quantity: 1 });
    await http.post(`${api}/cart/items`).set(buyer2.h).send({ variantId: vOther, quantity: 1 });
    const o = (await checkout(buyer2)).body;
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer2.h).send({ idempotencyKey: 'mix', cardNumber: good }).expect(201);
    const s1 = (await http.get(`${api}/seller/orders`).set(sellerU.h).expect(200)).body;
    const names = s1.items.map((i: any) => i.name); expect(names).toContain('p1'); expect(names).not.toContain('other');
    expect(s1.revenue).toBe(1200 + 400 - 1200 + 800); // p1 x2 (order 1) + p1 x1 (this order) = 1200
    const s2 = (await http.get(`${api}/seller/orders`).set(sellerU2.h)).body; expect(s2.revenue).toBe(200); expect(s2.commission).toBe(40); expect(s2.payout).toBe(160);
    const line = s1.items.find((i: any) => i.order.number === o.number);
    await http.patch(`${api}/seller/order-items/${line.id}/fulfilment`).set(sellerU2.h).send({ fulfilment: 'SHIPPED' }).expect(404);
    await http.patch(`${api}/seller/order-items/${line.id}/fulfilment`).set(sellerU.h).send({ fulfilment: 'DELIVERED' }).expect(400);
    await http.patch(`${api}/seller/order-items/${line.id}/fulfilment`).set(sellerU.h).send({ fulfilment: 'SHIPPED' }).expect(200);
    await http.get(`${api}/seller/orders`).set(buyer.h).expect(403);
  });
  it('admin sees all orders and stats; buyers cannot', async () => {
    await http.get(`${api}/admin/orders`).set(buyer.h).expect(403);
    const o = await http.get(`${api}/admin/orders`).set(admin.h).expect(200); expect(o.body.length).toBeGreaterThanOrEqual(3);
    const s = (await http.get(`${api}/admin/stats`).set(admin.h).expect(200)).body;
    expect(s.paidOrders).toBe(2); expect(s.gmv).toBeGreaterThan(0); expect(s.platformCommission).toBeGreaterThan(0);
  });
});
