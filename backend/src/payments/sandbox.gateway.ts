import { randomUUID } from 'crypto';
import { ChargeRequest, ChargeResult, PaymentGateway, RefundRequest, RefundResult } from './gateway';

/**
 * Sandbox gateway: behaves like a real one (Luhn-checked card, declines,
 * receipt references) but no money moves and no card is stored.
 * Test cards: 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined,
 * 4000 0000 0000 9995 is "insufficient funds".
 */
const luhn = (n: string) => {
  let s = 0; let alt = false;
  for (let i = n.length - 1; i >= 0; i--) {
    let d = +n[i];
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    s += d; alt = !alt;
  }
  return s % 10 === 0;
};

export class SandboxGateway implements PaymentGateway {
  readonly name = 'sandbox';
  readonly collectsCard = true;

  charge(req: ChargeRequest): ChargeResult {
    const n = String(req.cardNumber ?? '').replace(/[\s-]/g, '');
    const reference = 'mock_' + randomUUID().replace(/-/g, '').slice(0, 16);
    if (!/^\d{13,19}$/.test(n) || !luhn(n)) return { kind: 'INVALID', reference, reason: 'invalid_card_number' };
    if (n === '4000000000000002') return { kind: 'DECLINED', reference, reason: 'card_declined' };
    if (n === '4000000000009995') return { kind: 'DECLINED', reference, reason: 'insufficient_funds' };
    return { kind: 'CAPTURED', reference };
  }

  refund(req: RefundRequest): RefundResult {
    if (!req.reference) return { kind: 'REFUSED', reason: 'no_reference' };
    if (req.amount <= 0) return { kind: 'REFUSED', reason: 'invalid_amount' };
    return { kind: 'REFUNDED', reference: 'refund_' + randomUUID().replace(/-/g, '').slice(0, 16) };
  }
}
