import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { Empty, ErrorState, Loading } from '../components/States';
export const Badge = ({ s }: { s: string }) => { const t = useT(); const c = s === 'PAID' || s === 'DELIVERED' ? 'bg-emerald-100 text-emerald-700' : s === 'PENDING_PAYMENT' || s === 'NEW' || s === 'SHIPPED' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-600'; return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${c}`}>{t(s)}</span>; };
export function Orders() {
  const t = useT(); const q = useQuery({ queryKey: ['orders'], queryFn: () => api('/orders') });
  return (<div className="mx-auto max-w-3xl px-4 py-8"><h1 className="text-2xl font-extrabold mb-4">{t('yourorders')}</h1>
    {q.isError && <ErrorState onRetry={() => q.refetch()} />}
    {q.isLoading && <Loading />}
    {!q.isLoading && !q.isError && (q.data ?? []).length === 0 && <Empty title={t('yourorders')} hint={t('emptytitle')} action={t('shop')} to="/products" />}
    {(q.data ?? []).map((o: any) => <Link key={o.id} to={`/orders/${o.id}`} className="bg-white rounded-xl p-4 mb-3 flex justify-between items-center"><div><p className="font-bold">{o.number}</p><p className="text-xs text-slate-500">{new Date(o.createdAt).toLocaleString()}</p></div><div className="text-end"><Badge s={o.status} /><p className="font-bold mt-1">{money(o.total)} {t('egp')}</p></div></Link>)}</div>);
}
export function OrderDetail() {
  const { id } = useParams(); const [sp] = useSearchParams(); const t = useT(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['order', id], queryFn: () => api(`/orders/${id}`) });
  const myReturns = useQuery({ queryKey: ['returns'], queryFn: () => api('/returns') });
  const [reason, setReason] = useState(''); const [rmsg, setRmsg] = useState('');
  const ret = useMutation({ mutationFn: () => api('/returns', { method: 'POST', body: { orderId: id, reason } }),
    onSuccess: () => { setRmsg(t('returnssent')); setReason(''); qc.invalidateQueries({ queryKey: ['returns'] }); }, onError: (e: any) => setRmsg(e.message) });
  const o = q.data; if (!o) return <p className="p-8">{t('load')}</p>;
  const sh = o.shipment; const myRet = (myReturns.data ?? []).find((r: any) => r.orderId === o.id);
  return (<div className="mx-auto max-w-3xl px-4 py-8">{sp.get('paid') && <p className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 p-3 mb-4">{t('success')}</p>}
    <div className="flex justify-between items-center mb-4"><h1 className="text-2xl font-extrabold">{o.number}</h1><Badge s={o.status} /></div>
    <div className="bg-white rounded-xl divide-y">{o.items.map((i: any) => <div key={i.id} className="p-3 flex gap-3 items-center"><img src={i.imageUrl} alt="" className="h-14 w-14 rounded object-cover" /><div className="flex-1"><p className="font-semibold">{i.name}</p><p className="text-xs text-slate-500">× {i.quantity}</p></div><Badge s={i.fulfilment} /><p className="w-24 text-end">{money(Number(i.unitPrice) * i.quantity)}</p></div>)}</div>
    <div className="mt-4 text-sm text-end space-y-1"><p>{t('subtotal')}: {money(o.subtotal)}</p><p>{t('shipping')}: {Number(o.shipping) === 0 ? t('free') : money(o.shipping)}</p><p className="font-extrabold text-lg">{t('total')}: {money(o.total)} {t('egp')}</p></div>
    <p className="text-xs text-slate-500 mt-4">{o.address.fullName}, {o.address.street}, {o.address.city}, {o.address.governorate}</p>
    {Number(o.discount) > 0 && <p className="text-sm text-emerald-600 mt-2">{t('discount')} ({o.couponCode}): -{money(o.discount)} {t('egp')}</p>}
    <section className="mt-8 bg-white rounded-xl p-4">
      <h2 className="font-bold mb-3">{t('tracking')}</h2>
      {!sh && <p className="text-sm text-slate-500">{t('noshipment')}</p>}
      {sh && <><p className="text-sm text-slate-600 mb-3">{t('carrier')}: {sh.carrier} · {t('trackno')}: <b>{sh.trackingNumber}</b></p>
        <ol className="relative border-s-2 border-brand-200 space-y-4 ps-4">
          {sh.events.map((e: any) => <li key={e.id} className="relative"><span className="absolute -start-[23px] top-1 h-3 w-3 rounded-full bg-brand-500"></span>
            <p className="text-sm font-semibold">{t(e.status)}</p><p className="text-xs text-slate-400">{new Date(e.at).toLocaleString()}</p></li>)}
        </ol></>}
    </section>
    <section className="mt-6 bg-white rounded-xl p-4">
      <h2 className="font-bold mb-2">{t('returns')}</h2>
      {myRet ? <p className="text-sm flex items-center gap-2">{myRet.reason} <Badge s={myRet.status} />{myRet.adminNote && <span className="text-xs text-slate-500">{myRet.adminNote}</span>}</p>
        : sh?.status === 'DELIVERED' ? <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); ret.mutate(); }}>
          <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('reason')} className="flex-1 rounded-lg border px-3 py-2 text-sm" />
          <button disabled={ret.isPending} className="rounded-full bg-ink text-white px-5 py-2 text-sm font-bold">{t('requestreturn')}</button></form>
        : <p className="text-sm text-slate-400">—</p>}
      {rmsg && <p className="text-xs text-slate-500 mt-2">{rmsg}</p>}
    </section></div>);
}
