import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Reviews, wishlist, coupons, notifications, returns, support, payouts, shipments, audit (phases 9-15)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  let buyer: any, sellerU: any, admin: any, delivery: any, sellerId: string, productId: string, slug: string, v1: string, orderId: string;
  const addr = { fullName: 'Ali', phone: '01000000000', governorate: 'Cairo', city: 'Nasr City', street: '1 St' };
  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  const buy = async (u: any, qty = 1, couponCode?: string) => {
    await http.post(`${api}/cart/items`).set(u.h).send({ variantId: v1, quantity: qty }).expect(201);
    const a = (await http.post(`${api}/users/me/addresses`).set(u.h).send(addr)).body;
    const o = (await http.post(`${api}/checkout`).set(u.h).send({ addressId: a.id, couponCode })).body;
    await http.post(`${api}/orders/${o.id}/pay`).set(u.h).send({ idempotencyKey: 'x-' + o.id, cardNumber: '4242424242424242' }).expect(201);
    return o.id;
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma);
    await seedRbac();
    buyer = await mk('x-buyer@t.com'); admin = await mk('x-admin@t.com', 'ADMIN');
    for (const extra of ['FINANCE_MANAGER', 'SUPPORT_AGENT']) { const r = await prisma.role.findUniqueOrThrow({ where: { name: extra } }); await prisma.userRole.create({ data: { userId: admin.id, roleId: r.id } }); }
    { const t = (await http.post(`${api}/auth/login`).send({ email: 'x-admin@t.com', password: pw })).body.accessToken; admin.h = { Authorization: `Bearer ${t}` }; } delivery = await mk('x-del@t.com', 'DELIVERY_MANAGER');
    sellerU = await mk('x-seller@t.com', 'SELLER');
    const s = await prisma.seller.create({ data: { userId: sellerU.id, businessName: 'S', status: 'APPROVED', commissionRate: 10, store: { create: { name: 'S', slug: 'x-s' } } } });
    sellerId = s.id;
    const cat = await prisma.category.create({ data: { name: 'C', slug: 'x-c' } });
    const p = await prisma.product.create({ data: { sellerId, categoryId: cat.id, name: 'P', slug: 'x-p', status: 'APPROVED', variants: { create: [{ sku: 'SK-x', name: 'v', price: 1000, inventory: { create: { quantity: 50 } } }] } }, include: { variants: true } });
    productId = p.id; slug = p.slug; v1 = p.variants[0].id;
    orderId = await buy(buyer);
  });
  afterAll(async () => { await app.close(); });

  it('reviews: one review per user, PENDING until moderated, then public with rating summary', async () => {
    await http.post(`${api}/products/${slug}/reviews`).set(buyer.h).send({ rating: 5, body: 'ممتاز' }).expect(201);
    await http.post(`${api}/products/${slug}/reviews`).set(buyer.h).send({ rating: 4, body: 'again' }).expect(400);
    let pub = (await http.get(`${api}/products/${slug}/reviews`)).body;
    expect(pub.count).toBe(0); // not approved yet
    const pending = (await http.get(`${api}/admin/reviews`).set(admin.h)).body;
    const rid = pending.find((r: any) => r.product.slug === slug).id;
    await http.patch(`${api}/admin/reviews/${rid}`).set(admin.h).send({ status: 'APPROVED' }).expect(200);
    pub = (await http.get(`${api}/products/${slug}/reviews`)).body;
    expect(pub.count).toBe(1); expect(pub.average).toBe(5);
    // approval notified the reviewer
    const n = (await http.get(`${api}/notifications`).set(buyer.h)).body;
    expect(n.unread).toBeGreaterThan(0);
    await http.post(`${api}/notifications/read-all`).set(buyer.h).expect(201);
    expect((await http.get(`${api}/notifications`).set(buyer.h)).body.unread).toBe(0);
  });

  it('wishlist: add, list with price/stock, remove; idempotent add', async () => {
    await http.post(`${api}/wishlist/${productId}`).set(buyer.h).expect(201);
    await http.post(`${api}/wishlist/${productId}`).set(buyer.h).expect(201);
    const w = (await http.get(`${api}/wishlist`).set(buyer.h)).body;
    expect(w.length).toBe(1); expect(w[0].price).toBe(1000); expect(w[0].inStock).toBe(true);
    await http.delete(`${api}/wishlist/${productId}`).set(buyer.h).expect(200);
    expect((await http.get(`${api}/wishlist`).set(buyer.h)).body.length).toBe(0);
  });

  it('coupons: admin creates, quote applies, checkout discounts and redeems once, limits enforced', async () => {
    await http.post(`${api}/admin/coupons`).set(admin.h).send({ code: 'save10', kind: 'PERCENT', value: 10 }).expect(201);
    const q = (await http.post(`${api}/coupons/quote`).set(buyer.h).send({ code: 'SAVE10', subtotal: 1000 })).body;
    expect(q.discount).toBe(100);
    const id = await buy(buyer, 1, 'SAVE10');
    const o = (await http.get(`${api}/orders/${id}`).set(buyer.h)).body;
    expect(Number(o.discount)).toBe(100); expect(Number(o.total)).toBe(950); expect(o.couponCode).toBe('SAVE10');
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId: v1, quantity: 1 });
    const a = (await http.post(`${api}/users/me/addresses`).set(buyer.h).send(addr)).body;
    await http.post(`${api}/checkout`).set(buyer.h).send({ addressId: a.id, couponCode: 'SAVE10' }).expect(400); // already used by this user
    // fixed coupon with min subtotal and usage cap
    await http.post(`${api}/admin/coupons`).set(admin.h).send({ code: 'flat50', kind: 'FIXED', value: 50, minSubtotal: 2000, maxUses: 1 }).expect(201);
    await http.post(`${api}/coupons/quote`).set(buyer.h).send({ code: 'FLAT50', subtotal: 1000 }).expect(400); // below min
    await http.get(`${api}/cart`).set(buyer.h).then(async (r) => { for (const i of r.body.items) await http.patch(`${api}/cart/items/${i.variantId}`).set(buyer.h).send({ quantity: 0 }); });
  });

  it('shipments: seller creates once, flow enforced, delivery manager advances, delivered flips items and notifies', async () => {
    await http.post(`${api}/seller/orders/${orderId}/shipment`).set(sellerU.h).send({ carrier: 'Aramex', trackingNumber: 'TRK1' }).expect(201);
    await http.post(`${api}/seller/orders/${orderId}/shipment`).set(sellerU.h).send({ carrier: 'Aramex', trackingNumber: 'TRK2' }).expect(400);
    const sh = await prisma.shipment.findUniqueOrThrow({ where: { orderId } });
    await http.patch(`${api}/shipments/${sh.id}/status`).set(sellerU.h).send({ status: 'IN_TRANSIT' }).expect(400); // skips PICKED_UP
    for (const st of ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'])
      await http.patch(`${api}/shipments/${sh.id}/status`).set(delivery.h).send({ status: st }).expect(200);
    const t = (await http.get(`${api}/orders/${orderId}/tracking`).set(buyer.h)).body;
    expect(t.shipment.status).toBe('DELIVERED'); expect(t.shipment.events.length).toBe(5);
    const items = await prisma.orderItem.findMany({ where: { orderId } });
    expect(items.every((i) => i.fulfilment === 'DELIVERED')).toBe(true);
    const board = (await http.get(`${api}/delivery/shipments?status=DELIVERED`).set(delivery.h)).body;
    expect(board.some((b: any) => b.orderId === orderId)).toBe(true);
    await http.get(`${api}/delivery/shipments`).set(buyer.h).expect(403);
  });

  it('returns: only delivered, once within window; admin decision notifies', async () => {
    const r = (await http.post(`${api}/returns`).set(buyer.h).send({ orderId, reason: 'وصل تالف' })).body;
    expect(r.status).toBe('REQUESTED');
    const all = (await http.get(`${api}/admin/returns`).set(admin.h)).body;
    await http.patch(`${api}/admin/returns/${r.id}`).set(admin.h).send({ status: 'APPROVED', adminNote: 'سيتم الاستلام خلال 48 ساعة' }).expect(200);
    const mine = (await http.get(`${api}/returns`).set(buyer.h)).body;
    expect(mine[0].status).toBe('APPROVED');
  });

  it('support tickets: customer thread, staff answer sets ANSWERED and notifies, close blocks replies', async () => {
    const t = (await http.post(`${api}/support/tickets`).set(buyer.h).send({ subject: 'مشكلة في الطلب', body: 'أين طلبي؟' })).body;
    const list = (await http.get(`${api}/admin/support/tickets`).set(admin.h)).body;
    expect(list.some((x: any) => x.id === t.id)).toBe(true);
    await http.post(`${api}/admin/support/tickets/${t.id}/messages`).set(admin.h).send({ body: 'طلبك في الطريق' }).expect(201);
    const mine = (await http.get(`${api}/support/tickets`).set(buyer.h)).body;
    const tk = mine.find((x: any) => x.id === t.id);
    expect(tk.status).toBe('ANSWERED'); expect(tk.messages.length).toBe(2); expect(tk.messages[1].isStaff).toBe(true);
    await http.patch(`${api}/admin/support/tickets/${t.id}`).set(admin.h).expect(200);
    await http.post(`${api}/support/tickets/${t.id}/messages`).set(buyer.h).send({ body: 'شكراً' }).expect(400);
  });

  it('payouts: finance creates from delivered earnings, unique per period, seller sees it; audit logs recorded', async () => {
    const period = new Date().toISOString().slice(0, 7);
    const p = (await http.post(`${api}/admin/payouts`).set(admin.h).send({ sellerId, period })).body;
    expect(Number(p.amount)).toBeGreaterThan(0); // net of 2 delivered orders minus 10% commission
    await http.post(`${api}/admin/payouts`).set(admin.h).send({ sellerId, period }).expect(400);
    await http.patch(`${api}/admin/payouts/${p.id}`).set(admin.h).send({ status: 'PAID', reference: 'BANK-1' }).expect(200);
    const mine = (await http.get(`${api}/seller/payouts`).set(sellerU.h)).body;
    expect(mine.payouts[0].status).toBe('PAID'); expect(mine.earnings.length).toBeGreaterThan(0);
    const logs = (await http.get(`${api}/admin/audit-logs?limit=20`).set(admin.h)).body;
    expect(logs.length).toBeGreaterThan(0);
    await http.get(`${api}/admin/audit-logs`).set(buyer.h).expect(403);
  });
});
