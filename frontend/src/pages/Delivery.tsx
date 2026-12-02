import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
const FLOW = ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];
export default function Delivery() {
  const t = useT(); const qc = useQueryClient();
  const rows = useQuery({ queryKey: ['delivery'], queryFn: () => api('/delivery/shipments') });
  const adv = useMutation({ mutationFn: (a: { id: string; status: string }) => api(`/shipments/${a.id}/status`, { method: 'PATCH', body: { status: a.status } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['delivery'] }) });
  const byStatus = Object.fromEntries(FLOW.concat(['FAILED']).map((s) => [s, (rows.data ?? []).filter((r: any) => r.status === s)]));
  return (<div className="mx-auto max-w-7xl px-4 py-8"><h1 className="text-2xl font-extrabold mb-6">{t('delivery')}</h1>
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{Object.entries(byStatus).map(([st, list]: any) => (
      <div key={st} className="bg-slate-100 rounded-xl p-2">
        <p className="text-xs font-bold px-1 pb-2">{t(st)} <span className="text-slate-400">({list.length})</span></p>
        <div className="space-y-2">{list.map((r: any) => { const next = FLOW[FLOW.indexOf(r.status) + 1]; return (
          <div key={r.id} className="bg-white rounded-lg p-2 text-xs shadow-sm">
            <p className="font-bold">{r.order.number}</p>
            <p className="text-slate-500">{r.order.user.fullName}</p>
            <p className="text-slate-500">{r.order.address?.governorate} — {r.order.address?.city}</p>
            <p className="font-semibold mt-1">{money(r.order.total)} {t('egp')}</p>
            <p className="text-slate-400 mt-1">{r.carrier} · {r.trackingNumber}</p>
            {next && r.status !== 'DELIVERED' && <button onClick={() => adv.mutate({ id: r.id, status: next })} className="mt-2 w-full rounded-full bg-ink text-white py-1">{t('advance')} → {t(next)}</button>}
          </div>); })}</div>
      </div>))}</div></div>);
}
