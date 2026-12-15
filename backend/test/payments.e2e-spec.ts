import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { seedRbac } from '../prisma/seed';
import { resetDb } from './db-reset';
import { PAYMENT_GATEWAY, ChargeResult, PaymentGateway } from '../src/payments/gateway';
import { canOrderMove } from '../src/payments/transitions';

const GOOD = '4242 4242 4242 4242';
const DECLINED = '4000 0000 0000 0002';

/** A stand-in gateway, to prove swapping providers is a one-line change. */
class FakeGateway implements PaymentGateway {
  readonly name = 'fake';
  readonly collectsCard = false;
  charges = 0;
  charge(): ChargeResult { this.charges++; return { kind: 'CAPTURED', reference: 'fake_receipt_1' }; }
  refund() { return { kind: 'REFUNDED' as const, reference: 'fake_refund_1' }; }
}

describe('Payments: state machine and gateway seam (phase 36)', () => {
  let app: INestApplication; let prisma: PrismaService; let http: any;
  const api = '/api'; const pw = 'Passw0rdOK';
  const addr = { fullName: 'Ali', phone: '01000000000', governorate: 'Cairo', city: 'Nasr City', street: '1 St' };
  let buyer: any, fin: any, sellerId: string, variantId: string;

  const mk = async (email: string, role?: string) => {
    await http.post(`${api}/auth/register`).send({ email, password: pw, fullName: 'U ' + email });
    const u = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (role) { const r = await prisma.role.findUniqueOrThrow({ where: { name: role } }); await prisma.userRole.create({ data: { userId: u.id, roleId: r.id } }); }
    const t = (await http.post(`${api}/auth/login`).send({ email, password: pw })).body.accessToken;
    return { id: u.id, h: { Authorization: `Bearer ${t}` } };
  };
  const newOrder = async () => {
    await http.post(`${api}/cart/items`).set(buyer.h).send({ variantId, quantity: 1 }).expect(201);
    const a = (await http.post(`${api}/users/me/addresses`).set(buyer.h).send(addr)).body;
    return (await http.post(`${api}/checkout`).set(buyer.h).send({ addressId: a.id })).body;
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication({ rawBody: true }); setupApp(app); await app.init();
    prisma = app.get(PrismaService); http = request(app.getHttpServer());
    await resetDb(prisma); await seedRbac();
    buyer = await mk('pay-buyer@t.com'); fin = await mk('pay-fin@t.com', 'FINANCE_MANAGER');
    const seller = await mk('pay-seller@t.com', 'SELLER');
    const s = await prisma.seller.create({ data: { userId: seller.id, businessName: 'Pay Shop', status: 'APPROVED', commissionRate: 10, store: { create: { name: 'Pay Shop', slug: 'pay-shop' } } } });
    sellerId = s.id;
    const cat = await prisma.category.create({ data: { name: 'PC', slug: 'pay-c' } });
    const p = await prisma.product.create({ data: { sellerId, categoryId: cat.id, name: 'Thing', slug: 'pay-thing', status: 'APPROVED', images: { create: [{ url: 'https://x/y.jpg', credit: 'c' }] }, variants: { create: [{ sku: 'SK-PAY', name: 'v', price: 500, inventory: { create: { quantity: 10 } } }] } }, include: { variants: true } });
    variantId = p.variants[0].id;
  });
  afterAll(async () => { await app.close(); });

  it('the transition table only allows real moves', () => {
    expect(canOrderMove('PENDING_PAYMENT', 'PAID')).toBe(true);
    expect(canOrderMove('PENDING_PAYMENT', 'EXPIRED')).toBe(true);
    expect(canOrderMove('PAID', 'REFUNDED')).toBe(true);
    expect(canOrderMove('PAID', 'PENDING_PAYMENT')).toBe(false);
    expect(canOrderMove('REFUNDED', 'PAID')).toBe(false);
    expect(canOrderMove('EXPIRED', 'PAID')).toBe(false);
  });

  it('a declined card keeps the order payable and records one failed attempt', async () => {
    const o = await newOrder();
    const r = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-decline', cardNumber: DECLINED }).expect(201);
    expect(r.body.status).toBe('PENDING_PAYMENT');
    expect(r.body.payments[0].status).toBe('FAILED');
    expect(r.body.payments[0].failureReason).toBe('card_declined');
    expect(r.body.payments[0].provider).toBe('sandbox');
    const rows = await prisma.payment.findMany({ where: { orderId: o.id } });
    expect(rows.length).toBe(1);
    // the same order can still be paid afterwards
    const ok = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-decline-2', cardNumber: GOOD }).expect(201);
    expect(ok.body.status).toBe('PAID');
  });

  it('an unusable card number is refused before the gateway is called', async () => {
    const o = await newOrder();
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-invalid', cardNumber: '1234' }).expect(400);
    expect(await prisma.payment.count({ where: { orderId: o.id } })).toBe(0);
    expect((await prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe('PENDING_PAYMENT');
  });

  it('a capture moves the order once, takes the stock and replays safely', async () => {
    const o = await newOrder();
    const paid = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-ok', cardNumber: GOOD }).expect(201);
    expect(paid.body.status).toBe('PAID');
    expect(paid.body.payments.filter((x: any) => x.status === 'SUCCEEDED').length).toBe(1);
    const inv = await prisma.inventory.findUniqueOrThrow({ where: { variantId } });
    const movements = await prisma.inventoryMovement.count({ where: { variantId, reason: 'SALE' } });
    // replay: same answer, no second charge, no second movement
    const again = await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-ok', cardNumber: GOOD }).expect(201);
    expect(again.body.payments.filter((x: any) => x.status === 'SUCCEEDED').length).toBe(1);
    expect(await prisma.inventoryMovement.count({ where: { variantId, reason: 'SALE' } })).toBe(movements);
    // a paid order cannot be paid again
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-ok-2', cardNumber: GOOD }).expect(409);
    expect((await prisma.inventory.findUniqueOrThrow({ where: { variantId } })).quantity).toBe(inv.quantity);
  });

  it('a cancelled order can no longer be paid', async () => {
    const o = await newOrder();
    await http.post(`${api}/orders/${o.id}/cancel`).set(buyer.h).expect(201);
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-cancelled', cardNumber: GOOD }).expect(409);
  });

  it('refunds are finance-only, one-way and carry a receipt', async () => {
    const o = await newOrder();
    await http.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-refund', cardNumber: GOOD }).expect(201);
    await http.post(`${api}/admin/orders/${o.id}/refund`).set(buyer.h).send({}).expect(403);
    const r = await http.post(`${api}/admin/orders/${o.id}/refund`).set(fin.h).send({ reason: 'customer changed their mind' }).expect(201);
    expect(r.body.status).toBe('REFUNDED');
    await http.post(`${api}/admin/orders/${o.id}/refund`).set(fin.h).send({}).expect(400); // REFUNDED is terminal
    // an unpaid order has nothing to refund
    const unpaid = await newOrder();
    await http.post(`${api}/admin/orders/${unpaid.id}/refund`).set(fin.h).send({}).expect(400);
  });

  it('swapping the gateway is a provider change, not a rewrite', async () => {
    const gateway = new FakeGateway();
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PAYMENT_GATEWAY).useValue(gateway).compile();
    const app2 = mod.createNestApplication({ rawBody: true }); setupApp(app2); await app2.init();
    const http2 = request(app2.getHttpServer());
    const prisma2 = app2.get(PrismaService);
    try {
      // the same buyer, the same checkout path, a different money taker
      const a = (await http2.post(`${api}/users/me/addresses`).set(buyer.h).send(addr)).body;
      await http2.post(`${api}/cart/items`).set(buyer.h).send({ variantId, quantity: 1 }).expect(201);
      const o = (await http2.post(`${api}/checkout`).set(buyer.h).send({ addressId: a.id })).body;
      const paid = await http2.post(`${api}/orders/${o.id}/pay`).set(buyer.h).send({ idempotencyKey: 'p-fake', cardNumber: '' }).expect(201);
      expect(paid.body.status).toBe('PAID');
      const row = await prisma2.payment.findFirstOrThrow({ where: { orderId: o.id } });
      expect(row.provider).toBe('fake');
      expect(row.reference).toBe('fake_receipt_1');
      expect(gateway.charges).toBe(1);
      const refund = await http2.post(`${api}/admin/orders/${o.id}/refund`).set(fin.h).send({}).expect(201);
      expect(refund.body.status).toBe('REFUNDED');
    } finally { await app2.close(); }
  });
});
