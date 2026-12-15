import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';

/** A readable device label from a user-agent string; the raw string stays available. */
function deviceLabel(ua?: string | null) {
  if (!ua) return '—';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : /Firefox\//.test(ua) ? 'Firefox' : 'Browser';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

export default function Account() {
  const t = useT(); const qc = useQueryClient();
  const sessions = useQuery({ queryKey: ['sessions'], queryFn: () => api('/auth/sessions') });
  const refresh = () => qc.invalidateQueries({ queryKey: ['sessions'] });
  const revokeOne = useMutation({ mutationFn: (id: string) => api(`/auth/sessions/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  const revokeOthers = useMutation({ mutationFn: () => api('/auth/sessions', { method: 'DELETE' }), onSuccess: refresh });
  const rows: any[] = sessions.data ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">{t('sessions')}</h1>
        <span className="text-sm text-slate-400">{rows.length}</span>
        <button onClick={() => revokeOthers.mutate()} disabled={rows.length < 2 || revokeOthers.isPending}
          className="ms-auto rounded-full border px-4 py-1.5 text-sm font-bold disabled:opacity-40">{t('revokeothers')}</button>
      </div>
      <div className="bg-white rounded-xl divide-y">
        {sessions.isLoading && <p className="p-4 text-sm text-slate-400">{t('load')}</p>}
        {!sessions.isLoading && rows.length === 0 && <p className="p-4 text-sm text-slate-400">{t('nosessions')}</p>}
        {rows.map((s: any) => (
          <div key={s.id} className="p-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="flex-1">
              <b>{deviceLabel(s.userAgent)}</b>
              {s.current && <span className="ms-2 rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-xs font-bold">{t('thisdevice')}</span>}
              <br />
              <span className="text-xs text-slate-500">
                {t('lastused')}: {new Date(s.lastUsedAt ?? s.createdAt).toLocaleString()} · {s.ip ?? '—'}
              </span>
            </span>
            <button onClick={() => revokeOne.mutate(s.id)} disabled={revokeOne.isPending}
              className="rounded-full border px-3 py-1 text-xs font-bold">{t('revoke')}</button>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400">{t('sessionsnote')}</p>
    </div>
  );
}
