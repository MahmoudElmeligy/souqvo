import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import { Empty, ErrorState, Loading } from '../components/States';
export default function Notifications() {
  const t = useT(); const qc = useQueryClient();
  const n = useQuery({ queryKey: ['notifications'], queryFn: () => api('/notifications') });
  const all = useMutation({ mutationFn: () => api('/notifications/read-all', { method: 'POST' }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['notif-count'] }); } });
  const rows = n.data?.notifications ?? [];
  return (<div className="mx-auto max-w-3xl px-4 py-8"><div className="flex items-center justify-between mb-6"><h1 className="text-2xl font-extrabold">{t('notifications')}</h1>
    {n.data?.unread > 0 && <button onClick={() => all.mutate()} className="text-sm text-brand-600 font-semibold">{t('markread')}</button>}</div>
    {n.isError && <ErrorState onRetry={() => n.refetch()} />}
    {n.isLoading && <Loading />}
    {!n.isLoading && !n.isError && rows.length === 0 && <Empty title={t('nonotif')} />}
    <div className="bg-white rounded-xl divide-y">{rows.map((r: any) => (
      <div key={r.id} className={`p-4 text-sm ${r.readAt ? '' : 'bg-brand-50'}`}>
        <div className="flex items-center gap-2"><p className="font-bold flex-1">{r.title}</p><span className="text-xs text-slate-400">{new Date(r.createdAt).toLocaleString()}</span></div>
        <p className="text-slate-600 mt-1">{r.body}</p>
        {r.link && <Link to={r.link} className="text-brand-600 text-xs font-semibold mt-1 inline-block">{t('details')}</Link>}
      </div>))}</div></div>);
}
