import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import { Badge } from './Orders';
export default function Support() {
  const t = useT(); const qc = useQueryClient();
  const tickets = useQuery({ queryKey: ['tickets'], queryFn: () => api('/support/tickets') });
  const [open, setOpen] = useState<string | null>(null);
  const [subject, setSubject] = useState(''); const [body, setBody] = useState(''); const [reply, setReply] = useState('');
  const create = useMutation({ mutationFn: () => api('/support/tickets', { method: 'POST', body: { subject, body } }), onSuccess: () => { setSubject(''); setBody(''); qc.invalidateQueries({ queryKey: ['tickets'] }); } });
  const send = useMutation({ mutationFn: (id: string) => api(`/support/tickets/${id}/messages`, { method: 'POST', body: { body: reply } }), onSuccess: () => { setReply(''); qc.invalidateQueries({ queryKey: ['tickets'] }); } });
  return (<div className="mx-auto max-w-3xl px-4 py-8 space-y-6"><h1 className="text-2xl font-extrabold">{t('support')}</h1>
    <form className="bg-white rounded-xl p-4 space-y-3" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
      <h2 className="font-bold">{t('newticket')}</h2>
      <input required value={subject} onChange={(e) => setSubject(e.target.value)} aria-label={t('subject')} placeholder={t('subject')} className="w-full rounded-lg border px-3 py-2 text-sm" />
      <textarea required value={body} onChange={(e) => setBody(e.target.value)} aria-label={t('message')} placeholder={t('message')} className="w-full rounded-lg border px-3 py-2 text-sm" rows={3} />
      <button disabled={create.isPending} className="rounded-full bg-brand-500 text-white px-6 py-2 text-sm font-bold">{t('send')}</button>
    </form>
    <div className="space-y-3">{(tickets.data ?? []).map((tk: any) => (
      <div key={tk.id} className="bg-white rounded-xl p-4">
        <button className="w-full flex items-center gap-3 text-start" onClick={() => setOpen(open === tk.id ? null : tk.id)}>
          <span className="flex-1 font-bold text-sm">{tk.subject}</span><Badge s={tk.status} />
          <span className="text-xs text-slate-400">{new Date(tk.updatedAt).toLocaleDateString()}</span></button>
        {open === tk.id && <div className="mt-3 space-y-2 border-t pt-3">
          {tk.messages.map((m: any) => <div key={m.id} className={`text-sm rounded-lg p-2 ${m.isStaff ? 'bg-brand-50 me-8' : 'bg-slate-100 ms-8'}`}><p className="text-[11px] text-slate-400 mb-0.5">{m.isStaff ? t('staff') : t('you')}</p>{m.body}</div>)}
          {tk.status !== 'CLOSED' && <div className="flex gap-2"><input value={reply} onChange={(e) => setReply(e.target.value)} aria-label={t('reply')} placeholder={t('reply')} className="flex-1 rounded-lg border px-3 py-2 text-sm" />
            <button onClick={() => send.mutate(tk.id)} disabled={!reply} className="rounded-full bg-ink text-white px-4 py-1 text-sm">{t('send')}</button></div>}
        </div>}
      </div>))}</div></div>);
}
