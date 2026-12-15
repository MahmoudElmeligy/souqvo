import { BadRequestException } from '@nestjs/common';

/**
 * The order and payment state machines, in one place, so a status can only
 * move where the business allows it and every refusal reads the same way.
 */

export type OrderStatus = 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'REFUNDED';

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'CANCELLED', 'EXPIRED'],
  PAID: ['REFUNDED'],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
};

export function canOrderMove(from: OrderStatus, to: OrderStatus) {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertOrderTransition(from: OrderStatus, to: OrderStatus) {
  if (!canOrderMove(from, to)) throw new BadRequestException(`order cannot go from ${from} to ${to}`);
}

/** A payment attempt is written once and never rewritten; a new attempt is a new row. */
export function assertPaymentAttempt(kind: 'CAPTURED' | 'DECLINED' | 'INVALID') {
  if (!['CAPTURED', 'DECLINED', 'INVALID'].includes(kind)) throw new BadRequestException(`unknown payment outcome ${kind}`);
}
