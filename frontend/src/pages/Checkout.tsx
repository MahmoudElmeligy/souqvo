import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
const inp = 'w-full rounded-lg border px-3 py-2 bg-white text-sm';
export default function Checkout() {
  const t = useT(); const nav = useNavigate(); const qc = useQueryClient();
  const cart = useQuery({ queryKey: ['cart'], queryFn: () => api('/cart') });
  const addrs = useQuery({ queryKey: ['addresses'], queryFn: () => api('/users/me/addresses') });
  const [a, setA] = useState({ fullName: '', phone: '', governorate: 'Cairo', city: '', street: '' });
  const [order, setOrder] = useState<any>(null); const [card, setCard] = useState('4242 4242 4242 4242'); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [coupon, setCoupon] = useState(''); const [quote, setQuote] = useState<{ code: string; discount: number } | null>(null);
  const applyCoupon = async () => { setErr(''); try { setQuote(await api('/coupons/quote', { method: 'POST', body: { code: coupon, subtotal: cart.data?.subtotal ?? 0 } })); } catch (x: any) { setQuote(null); setErr(x.message); } };
  const [key] = useState(() => crypto.randomUUID());
  const place = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      let id = addrs.data?.find((x: any) => x.isDefault)?.id ?? addrs.data?.[0]?.id;
      if (!id) id = (await api('/users/me/addresses', { method: 'POST', body: a })).id;
      setOrder(await api('/checkout', { method: 'POST', body: { addressId: id, couponCode: quote?.code } })); qc.invalidateQueries({ queryKey: ['cart'] });
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  const pay = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const o = await api(`/orders/${order.id}/pay`, { method: 'POST', body: { idempotencyKey: key + ':' + (order.payments?.length ?? 0), cardNumber: card } });
      if (o.status === 'PAID') nav(`/orders/${o.id}?paid=1`); else { setOrder(o); setErr(t('declined')); }
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  if (order) return (<form onSubmit={pay} className="mx-auto max-w-md px-4 py-10 space-y-3">
    <h1 className="text-2xl font-extrabold">{t('pay')}</h1><p className="text-sm text-slate-500">{t('orderno')} {order.number} · {t('expires')}</p>
    <p className="text-3xl font-extrabold text-brand-600">{money(order.total)} {t('egp')}</p>
    <label className="text-sm">{t('card')}<input className={inp} value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" /></label>
    <p className="text-xs text-slate-500">{t('paysim')} {t('cardhint')}</p>{err && <p className="text-red-600 text-sm">{err}</p>}
    <button disabled={busy} className="w-full rounded-full bg-brand-500 text-white py-3 font-bold">{t('pay')}</button>
    <button type="button" className="text-xs text-slate-500 underline" onClick={async () => { await api(`/orders/${order.id}/cancel`, { method: 'POST' }); nav('/orders'); }}>{t('cancel')}</button></form>);
  const hasAddr = (addrs.data?.length ?? 0) > 0;
  return (<form onSubmit={place} className="mx-auto max-w-md px-4 py-10 space-y-3">
    <h1 className="text-2xl font-extrabold">{t('checkout')}</h1>
    {cart.data && <div className="text-sm text-slate-600 space-y-1"><p>{t('subtotal')}: {money(cart.data.subtotal)} · {t('shipping')}: {cart.data.shipping === 0 ? t('free') : money(cart.data.shipping)}</p>
      {quote && <p className="text-emerald-600">{t('discount')} ({quote.code}): -{money(quote.discount)}</p>}
      <p>{t('total')}: <b>{money(cart.data.total - (quote?.discount ?? 0))} {t('egp')}</b></p></div>}
    <div className="flex gap-2"><input className={inp} placeholder={t('coupon')} value={coupon} onChange={(e) => setCoupon(e.target.value)} />
      <button type="button" onClick={applyCoupon} disabled={!coupon} className="rounded-full border px-4 text-sm font-semibold">{t('apply')}</button></div>
    {hasAddr ? <p className="text-sm rounded-lg bg-white p-3 border">{addrs.data[0].fullName}, {addrs.data[0].street}, {addrs.data[0].city}, {addrs.data[0].governorate}</p> : <>
      <p className="font-semibold text-sm">{t('address')}</p>
      <input className={inp} placeholder={t('fullname')} value={a.fullName} onChange={(e) => setA({ ...a, fullName: e.target.value })} required />
      <input className={inp} placeholder={t('phone')} value={a.phone} onChange={(e) => setA({ ...a, phone: e.target.value })} required />
      <input className={inp} placeholder={t('gov')} value={a.governorate} onChange={(e) => setA({ ...a, governorate: e.target.value })} required />
      <input className={inp} placeholder={t('city')} value={a.city} onChange={(e) => setA({ ...a, city: e.target.value })} required />
      <input className={inp} placeholder={t('street')} value={a.street} onChange={(e) => setA({ ...a, street: e.target.value })} required /></>}
    {err && <p className="text-red-600 text-sm">{err}</p>}
    <button disabled={busy || !cart.data?.canCheckout} className="w-full rounded-full bg-ink text-white py-3 font-bold disabled:bg-slate-300">{t('placeorder')}</button></form>);
}
