import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';

const FLOW = ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const COLS = [...FLOW, 'FAILED'];

export default function Delivery() {
  const t = useT(); const qc = useQueryClient();
  const rows = useQuery({ queryKey: ['delivery'], queryFn: () => api('/delivery/shipments') });
  const adv = useMutation({ mutationFn: (a: { id: string; status: string }) => api(`/shipments/${a.id}/status`, { method: 'PATCH', body: { status: a.status } }), onSuccess: () => qc.invalidateQueries({ queryKey: ['delivery'] }) });
  const [status, setStatus] = useState('ALL');
  const [q, setQ] = useState('');

  const all: any[] = rows.data ?? [];
  const needle = q.trim().toLowerCase();
  const matches = all.filter((r) => {
    if (!needle) return true;
    const fields = [r.order?.number, r.order?.user?.fullName, r.order?.user?.phone, r.order?.address?.city, r.order?.address?.governorate, r.trackingNumber];
    return fields.some((v) => v != null && String(v).toLowerCase().includes(needle));
  });
  const counts = Object.fromEntries(COLS.map((s) => [s, matches.filter((r) => r.status === s).length]));
  const shown = status === 'ALL' ? matches : matches.filter((r) => r.status === status);

  return (<div className="mx-auto max-w-7xl px-4 py-8">
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <h1 className="text-2xl font-extrabold">{t('delivery')}</h1>
      <span className="text-sm text-slate-400">{shown.length} {t('shipmentcount')}</span>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchship')} aria-label={t('searchship')}
        className="ms-auto rounded-full border px-4 py-2 text-sm w-full sm:w-80" />
    </div>
    <div className="flex flex-wrap gap-2 mb-6" role="tablist">
      <button role="tab" aria-selected={status === 'ALL'} onClick={() => setStatus('ALL')} className={`rounded-full px-3 py-1 text-xs font-bold ${status === 'ALL' ? 'bg-ink text-white' : 'bg-white border'}`}>
        {t('allstatuses')} ({matches.length})</button>
      {COLS.map((s) => (
        <button key={s} role="tab" aria-selected={status === s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1 text-xs font-bold ${status === s ? 'bg-ink text-white' : 'bg-white border'}`}>
          {t(s)} ({counts[s]})</button>
      ))}
    </div>
    {shown.length === 0 && <p className="text-sm text-slate-400">{t('noShipMatch')}</p>}
    <div className={`grid gap-3 ${status === 'ALL' ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'}`}>
      {(status === 'ALL' ? COLS.filter((s) => counts[s] > 0) : [status]).map((st) => {
        const list = shown.filter((r) => r.status === st);
        return (
          <div key={st} className="bg-slate-100 rounded-xl p-2">
            <p className="text-xs font-bold px-1 pb-2">{t(st)} <span className="text-slate-400">({list.length})</span></p>
            <div className="space-y-2">{list.map((r: any) => {
              const next = FLOW[FLOW.indexOf(r.status) + 1];
              const last = r.events?.[0];
              return (
                <div key={r.id} className="bg-white rounded-lg p-2 text-xs shadow-sm">
                  <p className="font-bold">{r.order.number}</p>
                  <p className="text-slate-600">{r.order.user.fullName}</p>
                  {r.order.user.phone && <p className="text-slate-400" dir="ltr">{r.order.user.phone}</p>}
                  <p className="text-slate-500">{r.order.address?.governorate} — {r.order.address?.city}{r.order.address?.street ? ` — ${r.order.address.street}` : ''}</p>
                  <p className="font-semibold mt-1">{money(r.order.total)} {t('egp')}</p>
                  <p className="text-slate-400 mt-1">{r.carrier} · {r.trackingNumber}</p>
                  {last && <p className="text-slate-400">{t('lastupdate')}: {new Date(last.at).toLocaleDateString()}</p>}
                  {next && r.status !== 'DELIVERED' && <button onClick={() => adv.mutate({ id: r.id, status: next })} className="mt-2 w-full rounded-full bg-ink text-white py-1">{t('advance')} → {t(next)}</button>}
                </div>);
            })}</div>
          </div>);
      })}
    </div>
  </div>);
}
