import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { Badge } from './Orders';
export default function Seller() {
  const t = useT(); const qc = useQueryClient();
  const orders = useQuery({ queryKey: ['seller-orders'], queryFn: () => api('/seller/orders') });
  const prods = useQuery({ queryKey: ['seller-products'], queryFn: () => api('/seller/products') });
  const ful = useMutation({ mutationFn: (a: { id: string; f: string }) => api(`/seller/order-items/${a.id}/fulfilment`, { method: 'PATCH', body: { fulfilment: a.f } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['seller-orders'] }) });
  const o = orders.data;
  return (<div className="mx-auto max-w-5xl px-4 py-8 space-y-8"><h1 className="text-2xl font-extrabold">{t('seller')}</h1>
    {o && <div className="grid grid-cols-3 gap-3">{[['revenue', o.revenue], ['commission', o.commission], ['payout', o.payout]].map(([k, v]: any) => <div key={k} className="bg-white rounded-xl p-4"><p className="text-xs text-slate-500">{t(k)}</p><p className="text-xl font-extrabold">{money(v)} {t('egp')}</p></div>)}</div>}
    <section><h2 className="font-bold mb-3">{t('mystore')}</h2><div className="bg-white rounded-xl divide-y">{(o?.items ?? []).map((i: any) => <div key={i.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1"><b>{i.name}</b> × {i.quantity}<br /><span className="text-xs text-slate-500">{i.order.number}</span></span><Badge s={i.fulfilment} />
      {i.fulfilment === 'NEW' && <button className="rounded-full bg-ink text-white px-3 py-1" onClick={() => ful.mutate({ id: i.id, f: 'SHIPPED' })}>{t('ship')}</button>}
      {i.fulfilment === 'SHIPPED' && <button className="rounded-full bg-ink text-white px-3 py-1" onClick={() => ful.mutate({ id: i.id, f: 'DELIVERED' })}>{t('deliver')}</button>}</div>)}</div></section>
    <section><h2 className="font-bold mb-3">{t('products')}</h2><div className="bg-white rounded-xl divide-y">{(prods.data ?? []).map((p: any) => <div key={p.id} className="p-3 flex items-center gap-3 text-sm"><img src={p.images[0]?.url} alt="" className="h-10 w-10 rounded object-cover" /><span className="flex-1">{p.name}</span><span className="text-xs text-slate-500">{p.variants.map((v: any) => `${v.name}: ${v.inventory?.quantity ?? 0}`).join(' · ')}</span><span className="text-xs rounded-full bg-slate-100 px-2 py-1">{p.status}</span></div>)}</div></section></div>);
}
