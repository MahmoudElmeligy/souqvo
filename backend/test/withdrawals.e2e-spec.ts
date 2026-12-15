import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';

describe('Seller withdrawals (phase 32)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  const addr = { fullName: 'Ali', phone: '01000000000', governorate: 'Cairo', city: 'Nasr City', street: '1 St' };
  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  let seller: any, sellerId: string, buyer: any, fin: any, admin: any, other: any, variantId: string, itemId: string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma); await seedRbac();
    fin = await mk('w-fin@t.com', 'FINANCE_MANAGER'); admin = await mk('w-admin@t.com', 'ADMIN'); other = await mk('w-other@t.com');
    seller = await mk('w-seller@t.com', 'SELLER'); buyer = await mk('w-buyer@t.com');
    const s = await prisma.seller.create({ data: { userId: seller.id, businessName: 'W Shop', status: 'APPROVED', commissionRate: 10, store: { create: { name: 'W Shop', slug: 'w-shop' } } } });
    sellerId = s.id;
    const cat = await prisma.category.create({ data: { name: 'WC', slug: 'w-c' } });
    const p = await prisma.product.create({ data: { sellerId, categoryId: cat.id, name: 'Widget', slug: 'w-widget', status: 'APPROVED', images: { create: [{ url: 'https://x/y.jpg', credit: 'c' }] }, variants: { create: [{ sku: 'SK-W', name: 'v', price: 1000, inventory: { create: { quantity: 5 } } }] } }, include: { variants: true } });
    variantId = p.variants[0].id;
    // buyer completes one paid, delivered order: 1000 gross, 10% commission -> 900 net
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId, quantity: 1 }).expect(201);
    const a = (await http.post(`${api}/users/me/addresses`).set(buyer.h).send(addr)).body;
    const order = (await http.post(`${api}/checkout`).set(buyer.h).send({ addressId: a.id })).body;
    await http.post(`${api}/orders/${order.id}/pay`).set(buyer.h).send({ idempotencyKey: 'w-pay-1', cardNumber: '4242 4242 4242 4242' }).expect(201);
    itemId = (await prisma.orderItem.findFirstOrThrow({ where: { orderId: order.id } })).id;
    await http.patch(`${api}/seller/order-items/${itemId}/fulfilment`).set(seller.h).send({ fulfilment: 'SHIPPED' }).expect(200);
    await http.patch(`${api}/seller/order-items/${itemId}/fulfilment`).set(seller.h).send({ fulfilment: 'DELIVERED' }).expect(200);
  });
  afterAll(async () => { await app.close(); });

  it('available balance is delivered net earnings minus nothing yet', async () => {
    const r = await http.get(`${api}/seller/withdrawals`).set(seller.h).expect(200);
    expect(r.body.net).toBe(900); expect(r.body.committed).toBe(0); expect(r.body.available).toBe(900);
    expect(r.body.minAmount).toBe(100); expect(r.body.requests).toEqual([]);
  });

  it('guards: guests, non-sellers and unapproved sellers cannot read or request', async () => {
    await http.get(`${api}/seller/withdrawals`).expect(401);
    await http.get(`${api}/seller/withdrawals`).set(other.h).expect(403);
    await http.post(`${api}/seller/withdrawals`).set(other.h).send({ amount: 500 }).expect(403);
    await http.get(`${api}/admin/withdrawals`).set(seller.h).expect(403);
    await http.get(`${api}/admin/withdrawals`).set(admin.h).expect(403); // finance permission is not in the ADMIN role
  });

  it('rejects amounts below the minimum, above the balance and bad values', async () => {
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: 50 }).expect(400);
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: 901 }).expect(400);
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: -5 }).expect(400);
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({}).expect(400);
  });

  it('a request holds the balance so it cannot be requested twice', async () => {
    const r = await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: 500, note: 'rent' }).expect(201);
    expect(r.body.status).toBe('PENDING'); expect(Number(r.body.amount)).toBe(500);
    const after = await http.get(`${api}/seller/withdrawals`).set(seller.h).expect(200);
    expect(after.body.committed).toBe(500); expect(after.body.available).toBe(400);
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: 500 }).expect(400);
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: 400 }).expect(201);
  });

  it('finance sees the queue, approves, pays, and cannot skip or repeat steps', async () => {
    const list = await http.get(`${api}/admin/withdrawals`).set(fin.h).expect(200);
    expect(list.body.length).toBe(2);
    expect(list.body[0].seller.businessName).toBe('W Shop');
    const big = list.body.find((x: any) => Number(x.amount) === 500);
    const small = list.body.find((x: any) => Number(x.amount) === 400);
    await http.patch(`${api}/admin/withdrawals/${big.id}`).set(seller.h).send({ status: 'APPROVED' }).expect(403);
    await http.patch(`${api}/admin/withdrawals/${big.id}`).set(fin.h).send({ status: 'PAID' }).expect(400); // must approve first
    const ok = await http.patch(`${api}/admin/withdrawals/${big.id}`).set(fin.h).send({ status: 'APPROVED', adminNote: 'ok' }).expect(200);
    expect(ok.body.status).toBe('APPROVED'); expect(ok.body.decidedById).toBe(fin.id);
    await http.patch(`${api}/admin/withdrawals/${big.id}`).set(fin.h).send({ status: 'PAID' }).expect(200);
    await http.patch(`${api}/admin/withdrawals/${big.id}`).set(fin.h).send({ status: 'PAID' }).expect(400);
    // rejecting the second frees its hold
    await http.patch(`${api}/admin/withdrawals/${small.id}`).set(fin.h).send({ status: 'REJECTED', adminNote: 'later' }).expect(200);
    const after = await http.get(`${api}/seller/withdrawals`).set(seller.h).expect(200);
    expect(after.body.committed).toBe(500); expect(after.body.available).toBe(400);
    await http.post(`${api}/seller/withdrawals`).set(seller.h).send({ amount: 400 }).expect(201);
  });

  it('writes an audit entry for each step', async () => {
    const rows = await prisma.auditLog.findMany({ where: { entity: 'WithdrawalRequest' } });
    const actions = rows.map((r) => r.action).sort();
    expect(actions).toContain('withdrawal.request');
    expect(actions).toContain('withdrawal.approved');
    expect(actions).toContain('withdrawal.paid');
    expect(actions).toContain('withdrawal.rejected');
  });
});
