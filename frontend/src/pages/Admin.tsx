import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import Stars from '../components/Stars';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { Badge } from './Orders';
import AdminContent from '../components/AdminContent';
import { Empty, ErrorState, Loading } from '../components/States';
export default function Admin() {
  const t = useT(); const qc = useQueryClient();
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api('/admin/stats') });
  const orders = useQuery({ queryKey: ['admin-orders'], queryFn: () => api('/admin/orders') });
  const queue = useQuery({ queryKey: ['queue'], queryFn: () => api('/admin/products?status=PENDING') });
  const mod = useMutation({ mutationFn: (a: { id: string; act: string }) => api(`/admin/products/${a.id}/${a.act}`, { method: 'PATCH', body: a.act === 'reject' ? { reason: 'Rejected by admin' } : {} }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['queue'] }); qc.invalidateQueries({ queryKey: ['stats'] }); } });
  const [tab, setTab] = useState('main');
  const reviews = useQuery({ queryKey: ['admin-reviews'], queryFn: () => api('/admin/reviews'), enabled: tab === 'reviews' });
  const coupons = useQuery({ queryKey: ['admin-coupons'], queryFn: () => api('/admin/coupons'), enabled: tab === 'coupons' });
  const returnsQ = useQuery({ queryKey: ['admin-returns'], queryFn: () => api('/admin/returns'), enabled: tab === 'returns' });
  const ticketsQ = useQuery({ queryKey: ['admin-tickets'], queryFn: () => api('/admin/support/tickets'), enabled: tab === 'tickets' });
  const payoutsQ = useQuery({ queryKey: ['admin-payouts'], queryFn: () => api('/admin/payouts'), enabled: tab === 'payouts' });
  const sellersQ = useQuery({ queryKey: ['admin-sellers'], queryFn: () => api('/admin/sellers'), enabled: tab === 'payouts' });
  const auditQ = useQuery({ queryKey: ['admin-audit'], queryFn: () => api('/admin/audit-logs'), enabled: tab === 'audit' });
  const wdQ = useQuery({ queryKey: ['admin-withdrawals'], queryFn: () => api('/admin/withdrawals'), enabled: tab === 'withdrawals' });
  const invalidate = () => ['admin-reviews', 'admin-coupons', 'admin-returns', 'admin-tickets', 'admin-payouts'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const modReview = useMutation({ mutationFn: (a: { id: string; status: string }) => api(`/admin/reviews/${a.id}`, { method: 'PATCH', body: { status: a.status } }), onSuccess: invalidate });
  const decide = useMutation({ mutationFn: (a: { id: string; status: string }) => api(`/admin/returns/${a.id}`, { method: 'PATCH', body: { status: a.status } }), onSuccess: invalidate });
  const staffReply = useMutation({ mutationFn: (a: { id: string; body: string }) => api(`/admin/support/tickets/${a.id}/messages`, { method: 'POST', body: { body: a.body } }), onSuccess: invalidate });
  const closeTicket = useMutation({ mutationFn: (id: string) => api(`/admin/support/tickets/${id}`, { method: 'PATCH' }), onSuccess: invalidate });
  const couponMut = useMutation({ mutationFn: (body: any) => api('/admin/coupons', { method: 'POST', body }), onSuccess: invalidate });
  const toggleCoupon = useMutation({ mutationFn: (a: { id: string; active: boolean }) => api(`/admin/coupons/${a.id}`, { method: 'PATCH', body: { active: a.active } }), onSuccess: invalidate });
  const payoutMut = useMutation({ mutationFn: (body: any) => api('/admin/payouts', { method: 'POST', body }), onSuccess: invalidate });
  const decideWd = useMutation({ mutationFn: (a: { id: string; status: string }) => api(`/admin/withdrawals/${a.id}`, { method: 'PATCH', body: { status: a.status } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-withdrawals'] }) });
  const markPayout = useMutation({ mutationFn: (a: { id: string; status: string }) => api(`/admin/payouts/${a.id}`, { method: 'PATCH', body: { status: a.status, reference: 'DEMO-REF' } }), onSuccess: invalidate });
  const [cf, setCf] = useState({ code: '', kind: 'PERCENT', value: '', minSubtotal: '0', maxUses: '' });
  const [pf, setPf] = useState({ sellerId: '', period: new Date().toISOString().slice(0, 7) });
  const [replyTxt, setReplyTxt] = useState<Record<string, string>>({});
  const s = stats.data;
  const tabs: [string, string][] = [['main', t('admin')], ['content', t('content')], ['reviews', t('reviewsadmin')], ['coupons', t('couponsadmin')], ['returns', t('returnsadmin')], ['tickets', t('ticketsadmin')], ['payouts', t('payouts')], ['withdrawals', t('withdrawalsadmin')], ['audit', t('audit')]];
  return (<div className="mx-auto max-w-5xl px-4 py-8 space-y-8"><h1 className="text-2xl font-extrabold">{t('admin')}</h1>
    <nav className="flex gap-2 flex-wrap">{tabs.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === k ? 'bg-ink text-white' : 'bg-white border'}`}>{l}</button>)}</nav>
    {tab === 'content' && <AdminContent />}
    {tab === 'main' && <>
    {stats.isError && <ErrorState onRetry={() => stats.refetch()} />}
    {stats.isLoading && <Loading />}
    {s && <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[[t('gmv'), `${money(s.gmv)} ${t('egp')}`], [t('commission'), `${money(s.platformCommission)} ${t('egp')}`], [t('orders'), s.paidOrders], [t('users'), s.users], [t('sellers'), s.approvedSellers], [t('products'), s.approvedProducts], [t('pending'), s.pendingProducts]].map(([k, v]: any) => <div key={k} className="bg-white rounded-xl p-4"><p className="text-xs text-slate-500">{k}</p><p className="text-xl font-extrabold">{v}</p></div>)}</div>}
    <section><h2 className="font-bold mb-3">{t('moderation')}</h2>
      {queue.isError && <ErrorState onRetry={() => queue.refetch()} />}
      {queue.isLoading && <Loading />}
      {!queue.isLoading && !queue.isError && (queue.data ?? []).length === 0 && <Empty title={t('emptytitle')} />}
      <div className="bg-white rounded-xl divide-y">{(queue.data ?? []).map((p: any) => <div key={p.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1">{p.name}</span><button className="rounded-full bg-emerald-600 text-white px-3 py-1" onClick={() => mod.mutate({ id: p.id, act: 'approve' })}>{t('approve')}</button><button className="rounded-full bg-red-600 text-white px-3 py-1" onClick={() => mod.mutate({ id: p.id, act: 'reject' })}>{t('reject')}</button></div>)}</div></section>
    <section><h2 className="font-bold mb-3">{t('allorders')}</h2>
      {orders.isError && <ErrorState onRetry={() => orders.refetch()} />}
      {orders.isLoading && <Loading />}
      {!orders.isLoading && !orders.isError && (orders.data ?? []).length === 0 && <Empty title={t('emptytitle')} />}
      <div className="bg-white rounded-xl divide-y">{(orders.data ?? []).map((o: any) => <div key={o.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1"><b>{o.number}</b><br /><span className="text-xs text-slate-500">{o.user.email}</span></span><Badge s={o.status} /><span className="w-28 text-end font-bold">{money(o.total)} {t('egp')}</span></div>)}</div></section></>}
    {tab === 'reviews' && <section>
      {reviews.isError && <ErrorState onRetry={() => reviews.refetch()} />}
      {reviews.isLoading && <Loading />}
      {!reviews.isLoading && !reviews.isError && (reviews.data ?? []).length === 0 && <Empty title={t('noreviews')} />}
      <div className="bg-white rounded-xl divide-y">{(reviews.data ?? []).map((r: any) => <div key={r.id} className="p-3 text-sm">
      <div className="flex items-center gap-2"><Stars value={r.rating} /><b>{r.product.name}</b><span className="text-xs text-slate-400">{r.user.email}</span><span className="flex-1" />
        <button className="rounded-full bg-emerald-600 text-white px-3 py-1" onClick={() => modReview.mutate({ id: r.id, status: 'APPROVED' })}>{t('approve')}</button>
        <button className="rounded-full bg-red-600 text-white px-3 py-1" onClick={() => modReview.mutate({ id: r.id, status: 'REJECTED' })}>{t('reject')}</button></div>
      <p className="text-slate-600 mt-1">{r.title} — {r.body}</p></div>)}</div></section>}
    {tab === 'coupons' && <section className="space-y-3">
      {coupons.isError && <ErrorState onRetry={() => coupons.refetch()} />}
      {coupons.isLoading && <Loading />}
      <form className="bg-white rounded-xl p-4 flex flex-wrap gap-2 items-end text-sm" onSubmit={(e) => { e.preventDefault(); couponMut.mutate({ code: cf.code, kind: cf.kind, value: Number(cf.value), minSubtotal: Number(cf.minSubtotal || 0), maxUses: cf.maxUses ? Number(cf.maxUses) : undefined }); setCf({ code: '', kind: 'PERCENT', value: '', minSubtotal: '0', maxUses: '' }); }}>
        <input required placeholder={t('code')} value={cf.code} onChange={(e) => setCf({ ...cf, code: e.target.value })} className="rounded-lg border px-3 py-2" />
        <select value={cf.kind} onChange={(e) => setCf({ ...cf, kind: e.target.value })} className="rounded-lg border px-3 py-2"><option value="PERCENT">{t('PERCENT')}</option><option value="FIXED">{t('FIXED')}</option></select>
        <input required placeholder={t('value')} type="number" value={cf.value} onChange={(e) => setCf({ ...cf, value: e.target.value })} className="rounded-lg border px-3 py-2 w-24" />
        <input placeholder={t('minsub')} type="number" value={cf.minSubtotal} onChange={(e) => setCf({ ...cf, minSubtotal: e.target.value })} className="rounded-lg border px-3 py-2 w-28" />
        <input placeholder={t('maxuses')} type="number" value={cf.maxUses} onChange={(e) => setCf({ ...cf, maxUses: e.target.value })} className="rounded-lg border px-3 py-2 w-28" />
        <button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold">{t('createcoupon')}</button></form>
      <div className="bg-white rounded-xl divide-y">{(coupons.data ?? []).map((c: any) => <div key={c.id} className="p-3 flex items-center gap-3 text-sm">
        <b>{c.code}</b><span>{c.kind === 'PERCENT' ? `${c.value}%` : `${money(c.value)} ${t('egp')}`}</span>
        <span className="text-xs text-slate-400">{t('used')}: {c.usedCount}{c.maxUses ? `/${c.maxUses}` : ''}</span>
        {c.endsAt && <span className="text-xs text-slate-400">→ {new Date(c.endsAt).toLocaleDateString()}</span>}
        <span className="flex-1" /><button onClick={() => toggleCoupon.mutate({ id: c.id, active: !c.active })} className={`rounded-full px-3 py-1 text-xs font-bold ${c.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>{t('active')}</button></div>)}</div></section>}
    {tab === 'returns' && <section>
      {returnsQ.isError && <ErrorState onRetry={() => returnsQ.refetch()} />}
      {returnsQ.isLoading && <Loading />}<div className="bg-white rounded-xl divide-y">{(returnsQ.data ?? []).map((r: any) => <div key={r.id} className="p-3 flex items-center gap-3 text-sm">
      <span className="flex-1"><b>{r.order.number}</b> — {r.reason}<br /><span className="text-xs text-slate-400">{r.order.user.email}</span></span><Badge s={r.status} />
      {r.status === 'REQUESTED' && <><button className="rounded-full bg-emerald-600 text-white px-3 py-1" onClick={() => decide.mutate({ id: r.id, status: 'APPROVED' })}>{t('approve')}</button>
        <button className="rounded-full bg-red-600 text-white px-3 py-1" onClick={() => decide.mutate({ id: r.id, status: 'REJECTED' })}>{t('reject')}</button></>}
      {r.status === 'APPROVED' && <button className="rounded-full bg-ink text-white px-3 py-1" onClick={() => decide.mutate({ id: r.id, status: 'REFUNDED' })}>{t('REFUNDED')}</button>}</div>)}</div></section>}
    {tab === 'tickets' && <section>
      {ticketsQ.isError && <ErrorState onRetry={() => ticketsQ.refetch()} />}
      {ticketsQ.isLoading && <Loading />}<div className="bg-white rounded-xl divide-y">{(ticketsQ.data ?? []).map((tk: any) => <div key={tk.id} className="p-3 text-sm">
      <div className="flex items-center gap-2"><b className="flex-1">{tk.subject}</b><Badge s={tk.status} /><span className="text-xs text-slate-400">{tk.user.email}</span>
        {tk.status !== 'CLOSED' && <button className="rounded-full border px-3 py-1 text-xs" onClick={() => closeTicket.mutate(tk.id)}>{t('close')}</button>}</div>
      <div className="mt-2 space-y-1">{tk.messages.map((m: any) => <p key={m.id} className={`rounded-lg p-2 ${m.isStaff ? 'bg-brand-50' : 'bg-slate-100'}`}><span className="text-[10px] text-slate-400">{m.isStaff ? t('staff') : t('you')} · </span>{m.body}</p>)}</div>
      {tk.status !== 'CLOSED' && <div className="flex gap-2 mt-2"><input value={replyTxt[tk.id] ?? ''} onChange={(e) => setReplyTxt({ ...replyTxt, [tk.id]: e.target.value })} placeholder={t('answer')} className="flex-1 rounded-lg border px-3 py-1.5" />
        <button onClick={() => staffReply.mutate({ id: tk.id, body: replyTxt[tk.id] })} disabled={!replyTxt[tk.id]} className="rounded-full bg-ink text-white px-4 py-1">{t('send')}</button></div>}</div>)}</div></section>}
    {tab === 'withdrawals' && <section>
      {wdQ.isError && <ErrorState onRetry={() => wdQ.refetch()} />}
      {wdQ.isLoading && <Loading />}<div className="bg-white rounded-xl divide-y">{(wdQ.data ?? []).length === 0 ? <p className="p-4 text-sm text-slate-400">{t('norequests')}</p> :
      (wdQ.data ?? []).map((r: any) => <div key={r.id} className="p-3 flex flex-wrap items-center gap-3 text-sm">
        <span className="flex-1"><b>{r.seller.store?.name ?? r.seller.businessName}</b><br /><span className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString()}{r.note ? ' · ' + r.note : ''}{r.adminNote ? ' · ' + r.adminNote : ''}</span></span>
        <b>{money(r.amount)} {t('egp')}</b><Badge s={r.status} />
        {r.status === 'PENDING' && <><button className="rounded-full bg-emerald-600 text-white px-3 py-1" onClick={() => decideWd.mutate({ id: r.id, status: 'APPROVED' })}>{t('approve')}</button>
          <button className="rounded-full border px-3 py-1" onClick={() => decideWd.mutate({ id: r.id, status: 'REJECTED' })}>{t('reject')}</button></>}
        {r.status === 'APPROVED' && <button className="rounded-full bg-ink text-white px-3 py-1" onClick={() => decideWd.mutate({ id: r.id, status: 'PAID' })}>{t('markpaid')}</button>}
      </div>)}</div></section>}
    {tab === 'payouts' && <section className="space-y-3">
      {payoutsQ.isError && <ErrorState onRetry={() => payoutsQ.refetch()} />}
      {payoutsQ.isLoading && <Loading />}
      <form className="bg-white rounded-xl p-4 flex flex-wrap gap-2 items-end text-sm" onSubmit={(e) => { e.preventDefault(); payoutMut.mutate(pf); }}>
        <select value={pf.sellerId} onChange={(e) => setPf({ ...pf, sellerId: e.target.value })} required className="rounded-lg border px-3 py-2"><option value="">{t('sellers')}</option>
          {(sellersQ.data ?? []).map((x: any) => <option key={x.id} value={x.id}>{x.store?.name ?? x.businessName}</option>)}</select>
        <input type="month" value={pf.period} onChange={(e) => setPf({ ...pf, period: e.target.value })} className="rounded-lg border px-3 py-2" />
        <button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold">{t('createpayout')}</button></form>
      <div className="bg-white rounded-xl divide-y">{(payoutsQ.data ?? []).map((py: any) => <div key={py.id} className="p-3 flex items-center gap-3 text-sm">
        <span className="flex-1">{py.seller.store?.name ?? py.seller.businessName} · {py.period}</span><b>{money(py.amount)} {t('egp')}</b><Badge s={py.status} />
        {py.status === 'PENDING' && <button className="rounded-full bg-emerald-600 text-white px-3 py-1" onClick={() => markPayout.mutate({ id: py.id, status: 'PAID' })}>{t('markpaid')}</button>}</div>)}</div></section>}
    {tab === 'audit' && <section><div className="bg-white rounded-xl divide-y">{(auditQ.data ?? []).map((a: any) => <div key={a.id} className="p-3 flex items-center gap-3 text-xs">
      <b className="w-44 shrink-0">{a.action}</b><span className="text-slate-500 flex-1">{a.entity ?? ''} {a.entityId ?? ''}</span><span className="text-slate-400">{new Date(a.createdAt).toLocaleString()}</span></div>)}</div></section>}
  </div>);
}
