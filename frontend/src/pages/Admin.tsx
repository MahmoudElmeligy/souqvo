import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { Badge } from './Orders';
export default function Admin() {
  const t = useT(); const qc = useQueryClient();
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api('/admin/stats') });
  const orders = useQuery({ queryKey: ['admin-orders'], queryFn: () => api('/admin/orders') });
  const queue = useQuery({ queryKey: ['queue'], queryFn: () => api('/admin/products?status=PENDING') });
  const mod = useMutation({ mutationFn: (a: { id: string; act: string }) => api(`/admin/products/${a.id}/${a.act}`, { method: 'PATCH', body: a.act === 'reject' ? { reason: 'Rejected by admin (demo)' } : {} }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['queue'] }); qc.invalidateQueries({ queryKey: ['stats'] }); } });
  const s = stats.data;
  return (<div className="mx-auto max-w-5xl px-4 py-8 space-y-8"><h1 className="text-2xl font-extrabold">{t('admin')}</h1>
    {s && <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{[[t('gmv'), `${money(s.gmv)} ${t('egp')}`], [t('commission'), `${money(s.platformCommission)} ${t('egp')}`], [t('orders'), s.paidOrders], [t('users'), s.users], [t('sellers'), s.approvedSellers], [t('products'), s.approvedProducts], [t('pending'), s.pendingProducts]].map(([k, v]: any) => <div key={k} className="bg-white rounded-xl p-4"><p className="text-xs text-slate-500">{k}</p><p className="text-xl font-extrabold">{v}</p></div>)}</div>}
    <section><h2 className="font-bold mb-3">{t('moderation')}</h2><div className="bg-white rounded-xl divide-y">{(queue.data ?? []).length === 0 && <p className="p-3 text-sm text-slate-500">—</p>}{(queue.data ?? []).map((p: any) => <div key={p.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1">{p.name}</span><button className="rounded-full bg-emerald-600 text-white px-3 py-1" onClick={() => mod.mutate({ id: p.id, act: 'approve' })}>{t('approve')}</button><button className="rounded-full bg-red-600 text-white px-3 py-1" onClick={() => mod.mutate({ id: p.id, act: 'reject' })}>{t('reject')}</button></div>)}</div></section>
    <section><h2 className="font-bold mb-3">{t('allorders')}</h2><div className="bg-white rounded-xl divide-y">{(orders.data ?? []).map((o: any) => <div key={o.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1"><b>{o.number}</b><br /><span className="text-xs text-slate-500">{o.user.email}</span></span><Badge s={o.status} /><span className="w-28 text-end font-bold">{money(o.total)} {t('egp')}</span></div>)}</div></section></div>);
}
