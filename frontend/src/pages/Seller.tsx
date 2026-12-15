import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { Badge } from './Orders';
import SellerStore from '../components/SellerStore';
export default function Seller() {
  const t = useT(); const qc = useQueryClient();
  const orders = useQuery({ queryKey: ['seller-orders'], queryFn: () => api('/seller/orders') });
  const prods = useQuery({ queryKey: ['seller-products'], queryFn: () => api('/seller/products') });
  const ful = useMutation({ mutationFn: (a: { id: string; f: string }) => api(`/seller/order-items/${a.id}/fulfilment`, { method: 'PATCH', body: { fulfilment: a.f } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['seller-orders'] }) });
  const payouts = useQuery({ queryKey: ['seller-payouts'], queryFn: () => api('/seller/payouts') });
  const [carrier, setCarrier] = useState(''); const [trk, setTrk] = useState(''); const [shipFor, setShipFor] = useState<string | null>(null); const [serr, setSerr] = useState('');
  const mkShip = useMutation({ mutationFn: (orderId: string) => api(`/seller/orders/${orderId}/shipment`, { method: 'POST', body: { carrier, trackingNumber: trk } }),
    onSuccess: () => { setShipFor(null); setCarrier(''); setTrk(''); setSerr(''); }, onError: (e: any) => setSerr(e.message) });
  const o = orders.data;
  return (<div className="mx-auto max-w-5xl px-4 py-8 space-y-8"><h1 className="text-2xl font-extrabold">{t('seller')}</h1>
    <SellerStore />
    {o && <div className="grid grid-cols-3 gap-3">{[['revenue', o.revenue], ['commission', o.commission], ['payout', o.payout]].map(([k, v]: any) => <div key={k} className="bg-white rounded-xl p-4"><p className="text-xs text-slate-500">{t(k)}</p><p className="text-xl font-extrabold">{money(v)} {t('egp')}</p></div>)}</div>}
    <section><h2 className="font-bold mb-3">{t('mystore')}</h2><div className="bg-white rounded-xl divide-y">{(o?.items ?? []).map((i: any) => <div key={i.id} className="p-3 flex flex-wrap items-center gap-3 text-sm"><span className="flex-1"><b>{i.name}</b> × {i.quantity}<br /><span className="text-xs text-slate-500">{i.order.number}</span></span><Badge s={i.fulfilment} />
      {i.fulfilment === 'NEW' && <button className="rounded-full bg-ink text-white px-3 py-1" onClick={() => ful.mutate({ id: i.id, f: 'SHIPPED' })}>{t('ship')}</button>}
      {i.fulfilment === 'SHIPPED' && <button className="rounded-full bg-ink text-white px-3 py-1" onClick={() => ful.mutate({ id: i.id, f: 'DELIVERED' })}>{t('deliver')}</button>}
      <button className="rounded-full border px-3 py-1" onClick={() => setShipFor(shipFor === i.orderId ? null : i.orderId)}>{t('createshipment')}</button>
      {shipFor === i.orderId && <form className="w-full flex gap-2 mt-2" onSubmit={(e) => { e.preventDefault(); mkShip.mutate(i.orderId); }}>
        <input required value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder={t('carrierph')} className="rounded-lg border px-2 py-1" />
        <input required value={trk} onChange={(e) => setTrk(e.target.value)} placeholder={t('trackph')} className="rounded-lg border px-2 py-1" />
        <button className="rounded-full bg-brand-500 text-white px-4 py-1 font-bold">{t('send')}</button></form>}
      {serr && <p className="text-xs text-red-500 w-full">{serr}</p>}</div>)}</div></section>
    <section><h2 className="font-bold mb-3">{t('payouts')}</h2>
      <div className="bg-white rounded-xl p-4 mb-3"><p className="text-xs font-bold text-slate-500 mb-2">{t('earnings')}</p>
        <table className="w-full text-sm"><thead><tr className="text-slate-400 text-xs"><th className="text-start">{t('period')}</th><th className="text-end">{t('gross')}</th><th className="text-end">{t('commission')}</th><th className="text-end">{t('net')}</th></tr></thead>
        <tbody>{(payouts.data?.earnings ?? []).map((e: any) => <tr key={e.period} className="border-t"><td className="py-1">{e.period}</td><td className="text-end">{money(e.gross)}</td><td className="text-end">{money(e.commission)}</td><td className="text-end font-bold">{money(e.net)}</td></tr>)}</tbody></table></div>
      <div className="bg-white rounded-xl divide-y">{(payouts.data?.payouts ?? []).map((py: any) => <div key={py.id} className="p-3 flex flex-wrap items-center gap-3 text-sm"><span className="flex-1">{py.period}</span><b>{money(py.amount)} {t('egp')}</b><Badge s={py.status} />{py.reference && <span className="text-xs text-slate-400">{py.reference}</span>}</div>)}</div></section>
    <section><h2 className="font-bold mb-3">{t('products')}</h2><div className="bg-white rounded-xl divide-y">{(prods.data ?? []).map((p: any) => <div key={p.id} className="p-3 flex flex-wrap items-center gap-3 text-sm"><img src={p.images[0]?.url} alt="" className="h-10 w-10 rounded object-cover" /><span className="flex-1">{p.name}</span><span className="text-xs text-slate-500">{p.variants.map((v: any) => `${v.name}: ${v.inventory?.quantity ?? 0}`).join(' · ')}</span><span className="text-xs rounded-full bg-slate-100 px-2 py-1">{p.status}</span></div>)}</div></section></div>);
}
