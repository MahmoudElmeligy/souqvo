import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';

const inp = 'rounded-lg border px-3 py-2 w-full text-sm';

/** Seller edits their own storefront: name, slug, description and branding. */
export default function SellerStore() {
  const t = useT(); const qc = useQueryClient();
  const q = useQuery({ queryKey: ['seller-store'], queryFn: () => api('/seller/store') });
  const [f, setF] = useState({ name: '', slug: '', description: '', logoUrl: '', bannerUrl: '', themeColor: '#f97316' });
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const s: any = q.data;
    if (s) setF({ name: s.name ?? '', slug: s.slug ?? '', description: s.description ?? '', logoUrl: s.logoUrl ?? '', bannerUrl: s.bannerUrl ?? '', themeColor: s.themeColor ?? '#f97316' });
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => api('/seller/store', { method: 'PATCH', body: {
      name: f.name, slug: f.slug, description: f.description || undefined,
      logoUrl: f.logoUrl || undefined, bannerUrl: f.bannerUrl || undefined, themeColor: f.themeColor || undefined,
    } }),
    onSuccess: () => { setMsg(t('saved')); qc.invalidateQueries({ queryKey: ['seller-store'] }); qc.invalidateQueries({ queryKey: ['stores'] }); },
    onError: (e: any) => setMsg(e.message),
  });
  return (
    <section className="space-y-3">
      <h2 className="font-bold">{t('storesettings')}</h2>
      <form className="bg-white rounded-xl p-4 grid md:grid-cols-2 gap-3 text-sm" onSubmit={(e) => { e.preventDefault(); setMsg(''); save.mutate(); }}>
        <label className="text-xs font-bold">{t('storename')}<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inp + ' mt-1'} /></label>
        <label className="text-xs font-bold">{t('storeslug')}<input required value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} className={inp + ' mt-1'} /></label>
        <label className="text-xs font-bold md:col-span-2">{t('storedesc')}<textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={inp + ' mt-1'} /></label>
        <label className="text-xs font-bold">{t('logourl')}<input value={f.logoUrl} onChange={(e) => setF({ ...f, logoUrl: e.target.value })} className={inp + ' mt-1'} placeholder="https://" /></label>
        <label className="text-xs font-bold">{t('bannerurl')}<input value={f.bannerUrl} onChange={(e) => setF({ ...f, bannerUrl: e.target.value })} className={inp + ' mt-1'} placeholder="https://" /></label>
        <label className="text-xs font-bold">{t('themecolor')}
          <span className="flex items-center gap-2 mt-1"><input type="color" value={f.themeColor} onChange={(e) => setF({ ...f, themeColor: e.target.value })} className="h-9 w-12 rounded border" />
            <input value={f.themeColor} onChange={(e) => setF({ ...f, themeColor: e.target.value })} className={inp} /></span></label>
        <div className="flex items-center gap-3 md:col-span-2"><button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold">{t('save')}</button>
          {msg && <span className="text-xs text-slate-600">{msg}</span>}</div>
      </form>
    </section>
  );
}
