import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { notify } from '../extras/shop-extras.controller';
import { closeUnpaidOrder } from '../orders/order-lifecycle';
import { ChargeRequest, PAYMENT_GATEWAY, PaymentGateway } from './gateway';
import { assertOrderTransition } from './transitions';

const money = (n: number) => Math.round(n * 100) / 100;

/**
 * Everything about taking money for an order, expressed against the gateway
 * interface: idempotency, the payment row, the order transition and the stock
 * side effects. The controller only shapes the HTTP answer.
 */
@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService, @Inject(PAYMENT_GATEWAY) private gateway: PaymentGateway) {}

  get providerName() {
    return this.gateway.name;
  }

  /** Pay a pending order. Safe to retry with the same idempotency key. */
  async pay(orderId: string, userId: string, cardNumber: string, idempotencyKey: string) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, userId } });
    if (!order) throw new NotFoundException();

    const prior = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
    if (prior) {
      if (prior.orderId !== orderId) throw new ConflictException('Idempotency key used for another order');
      return { replayed: true as const };
    }
    if (order.status !== 'PENDING_PAYMENT') throw new ConflictException(`Order is ${order.status}`);
    if (order.expiresAt < new Date()) {
      // The window closed: release the stock now instead of leaving it for the sweep.
      await closeUnpaidOrder(this.prisma, orderId, 'EXPIRED');
      throw new ConflictException('Reservation expired, please check out again');
    }

    const request: ChargeRequest = {
      orderId: order.id,
      orderNumber: order.number,
      amount: Number(order.total),
      currency: 'EGP',
      cardNumber,
      idempotencyKey,
    };
    const result = await this.gateway.charge(request);

    // A malformed card never reached the gateway: nothing is recorded, the caller gets a 400.
    if (result.kind === 'INVALID') throw new BadRequestException('Invalid card number');

    if (result.kind === 'DECLINED') {
      await this.prisma.payment.create({
        data: { orderId, status: 'FAILED', amount: order.total, reference: result.reference, failureReason: result.reason, idempotencyKey, provider: this.gateway.name },
      });
      return { replayed: false as const };
    }

    assertOrderTransition(order.status as any, 'PAID');
    await this.prisma.$transaction(async (tx) => {
      // Only one request can flip PENDING_PAYMENT -> PAID.
      const flipped = await tx.order.updateMany({ where: { id: orderId, status: 'PENDING_PAYMENT', expiresAt: { gt: new Date() } }, data: { status: 'PAID', paidAt: new Date() } });
      if (flipped.count === 0) throw new ConflictException('Order can no longer be paid');
      const items = await tx.orderItem.findMany({ where: { orderId } });
      for (const i of items) {
        const r = await tx.$executeRaw`UPDATE inventory SET quantity = quantity - ${i.quantity}, reserved = reserved - ${i.quantity}, "updatedAt" = now() WHERE "variantId" = ${i.variantId} AND reserved >= ${i.quantity} AND quantity >= ${i.quantity}`;
        if (r === 0) throw new ConflictException('Stock inconsistency');
        await tx.inventoryMovement.create({ data: { variantId: i.variantId, delta: -i.quantity, reason: 'SALE', note: order.number } });
      }
      await tx.payment.create({
        data: { orderId, status: 'SUCCEEDED', amount: order.total, reference: result.reference, idempotencyKey, provider: this.gateway.name },
      });
    });
    await notify(this.prisma, order.userId, 'تم استلام طلبك', `طلبك ${order.number} مدفوع وسيتم تجهيزه للشحن.`, '/orders/' + orderId);
    return { replayed: false as const };
  }

  /** Refund a paid order in full; returns the refund receipt reference. */
  async refund(orderId: string, reason?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId }, include: { payments: { where: { status: 'SUCCEEDED' }, orderBy: { createdAt: 'desc' }, take: 1 } } });
    if (!order) throw new NotFoundException();
    const paid = order.payments[0];
    if (!paid) throw new BadRequestException('order has no successful payment');
    assertOrderTransition(order.status as any, 'REFUNDED');
    const result = await this.gateway.refund({ reference: paid.reference, amount: money(Number(order.total)), reason });
    if (result.kind === 'REFUSED') throw new BadRequestException(`refund refused: ${result.reason}`);
    const updated = await this.prisma.order.update({ where: { id: orderId }, data: { status: 'REFUNDED' } });
    await notify(this.prisma, order.userId, 'تم رد المبلغ', `تم رد مبلغ طلبك ${order.number}.`, '/orders/' + orderId);
    return { order: updated, refundReference: result.reference };
  }
}
