/**
 * The seam between Souqvo and whatever takes the money.
 *
 * Everything above this interface (order state, idempotency, stock, receipts)
 * is gateway-agnostic. Swapping the sandbox for Paymob, Fawry or Stripe means
 * writing one adapter that implements `PaymentGateway` and registering it in
 * PaymentsModule: no controller, service or test above it has to change.
 */

export type ChargeRequest = {
  orderId: string;
  orderNumber: string;
  amount: number;
  currency: string;
  cardNumber: string;
  idempotencyKey: string;
};

export type ChargeResult =
  /** Money is captured; `reference` is the gateway's receipt id. */
  | { kind: 'CAPTURED'; reference: string }
  /** The card was refused (decline, insufficient funds); the order stays payable. */
  | { kind: 'DECLINED'; reference: string; reason: string }
  /** The request never reached the network (bad card number); nothing was attempted. */
  | { kind: 'INVALID'; reference: string; reason: string };

export type RefundRequest = { reference: string; amount: number; reason?: string };
export type RefundResult = { kind: 'REFUNDED'; reference: string } | { kind: 'REFUSED'; reason: string };

export interface PaymentGateway {
  /** Stable name stored on every payment row, e.g. "sandbox". */
  readonly name: string;
  /** Whether this gateway needs a card number at all (hosted pages do not). */
  readonly collectsCard: boolean;
  charge(req: ChargeRequest): ChargeResult | Promise<ChargeResult>;
  refund(req: RefundRequest): RefundResult | Promise<RefundResult>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
