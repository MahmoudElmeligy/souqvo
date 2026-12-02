/**
 * Sandbox payment gateway. It behaves like a real one (Luhn-checked card,
 * declines, references) but no money moves and no card is stored.
 * Test cards: 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined,
 * 4000 0000 0000 9995 is "insufficient funds".
 */
import { randomUUID } from 'crypto';
const luhn = (n: string) => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
export function chargeCard(raw: string, _amount: number): { valid: boolean; ok: boolean; reference: string; reason?: string } {
  const n = raw.replace(/[\s-]/g, '');
  const reference = 'mock_' + randomUUID().replace(/-/g, '').slice(0, 16);
  if (!/^\d{13,19}$/.test(n) || !luhn(n)) return { valid: false, ok: false, reference };
  if (n === '4000000000000002') return { valid: true, ok: false, reference, reason: 'card_declined' };
  if (n === '4000000000009995') return { valid: true, ok: false, reference, reason: 'insufficient_funds' };
  return { valid: true, ok: true, reference };
}
