import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money, useAuth } from '../lib/api';
import { useT } from '../lib/i18n';
import { Empty } from '../components/States';
export default function Cart() {
  const t = useT(); const qc = useQueryClient(); const user = useAuth((s) => s.user);
  const cart = useQuery({ queryKey: ['cart'], queryFn: () => api('/cart'), enabled: !!user });
  const set = useMutation({ mutationFn: (a: { id: string; q: number }) => api(`/cart/items/${a.id}`, { method: 'PATCH', body: { quantity: a.q } }), onSuccess: (d) => qc.setQueryData(['cart'], d) });
  if (!user) return <p className="p-8"><Link className="underline" to="/login">{t('loginreq')}</Link></p>;
  const c = cart.data; if (!c) return <p className="p-8">{t('load')}</p>;
  if (c.items.length === 0) return (<div className="mx-auto max-w-4xl px-4 py-8"><h1 className="text-2xl font-extrabold mb-6">{t('cart')}</h1>
    <Empty title={t('empty')} action={t('shop')} to="/products" /></div>);
  return (<div className="mx-auto max-w-4xl px-4 py-8"><h1 className="text-2xl font-extrabold mb-6">{t('cart')}</h1>
    <div className="grid md:grid-cols-3 gap-6">
    <div className="md:col-span-2 space-y-3">{c.items.map((i: any) => (
      <div key={i.variantId} className="bg-white rounded-xl p-3 flex gap-3 items-center">
        <img src={i.image} alt="" className="h-20 w-20 rounded-lg object-cover" loading="lazy" decoding="async" />
        <div className="flex-1"><Link to={`/products/${i.slug}`} className="font-semibold">{i.name}</Link><p className="text-xs text-slate-500">{i.variantName} · {t('soldby')}{i.store}</p>
          {!i.purchasable && <p className="text-xs text-red-500">{t('outofstock')} ({i.available})</p>}</div>
        <input type="number" min={0} max={20} defaultValue={i.quantity} className="w-16 rounded border px-2 py-1" onBlur={(e) => Number(e.target.value) !== i.quantity && set.mutate({ id: i.variantId, q: Number(e.target.value) })} />
        <p className="w-24 text-end font-bold">{money(i.lineTotal)}</p>
        <button className="text-xs text-red-500" onClick={() => set.mutate({ id: i.variantId, q: 0 })}>{t('remove')}</button></div>))}</div>
    <div className="bg-white rounded-xl p-5 h-fit space-y-2 text-sm">
      <p className="flex justify-between"><span>{t('subtotal')}</span><span>{money(c.subtotal)} {t('egp')}</span></p>
      <p className="flex justify-between"><span>{t('shipping')}</span><span>{c.shipping === 0 ? t('free') : `${money(c.shipping)} ${t('egp')}`}</span></p>
      <p className="flex justify-between font-extrabold text-lg border-t pt-2"><span>{t('total')}</span><span>{money(c.total)} {t('egp')}</span></p>
      <Link to="/checkout" className={`block text-center rounded-full py-3 font-bold text-white ${c.canCheckout ? 'bg-brand-500 hover:bg-brand-600' : 'bg-slate-300 pointer-events-none'}`}>{t('checkout')}</Link></div></div></div>);
}
