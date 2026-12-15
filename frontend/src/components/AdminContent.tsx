import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';

const box = 'bg-white rounded-xl p-4 space-y-2 text-sm';
const inp = 'rounded-lg border px-3 py-2';

/** Admin tab: banners, campaigns, pages and general settings. */
export default function AdminContent() {
  const t = useT(); const qc = useQueryClient();
  const banners = useQuery({ queryKey: ['admin-banners'], queryFn: () => api('/admin/banners') });
  const campaigns = useQuery({ queryKey: ['admin-campaigns'], queryFn: () => api('/admin/campaigns') });
  const pages = useQuery({ queryKey: ['admin-pages'], queryFn: () => api('/admin/pages') });
  const settings = useQuery({ queryKey: ['admin-settings'], queryFn: () => api('/admin/settings') });
  const refresh = () => ['admin-banners', 'admin-campaigns', 'admin-pages', 'admin-settings'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const [bf, setBf] = useState({ title: '', subtitle: '', linkUrl: '/products' });
  const [cf, setCf] = useState({ slug: '', title: '', badgeText: '' });
  const [pf, setPf] = useState({ slug: '', title: '', body: '' });
  const settingsMap: Record<string, string> = Object.fromEntries(((settings.data as any[]) ?? []).map((s) => [s.key, s.value]));
  const [sf, setSf] = useState<Record<string, string> | null>(null);
  const sv = sf ?? { announcement: settingsMap.announcement ?? '', siteTagline: settingsMap.siteTagline ?? '', supportEmail: settingsMap.supportEmail ?? '', freeShippingThreshold: settingsMap.freeShippingThreshold ?? '' };

  const addBanner = useMutation({ mutationFn: () => api('/admin/banners', { method: 'POST', body: { title: bf.title, subtitle: bf.subtitle || undefined, linkUrl: bf.linkUrl || undefined } }), onSuccess: () => { setBf({ title: '', subtitle: '', linkUrl: '/products' }); refresh(); } });
  const toggleBanner = useMutation({ mutationFn: (a: any) => api(`/admin/banners/${a.id}`, { method: 'PATCH', body: { isActive: !a.isActive } }), onSuccess: refresh });
  const delBanner = useMutation({ mutationFn: (id: string) => api(`/admin/banners/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  const addCampaign = useMutation({ mutationFn: () => api('/admin/campaigns', { method: 'POST', body: { slug: cf.slug, title: cf.title, badgeText: cf.badgeText || undefined } }), onSuccess: () => { setCf({ slug: '', title: '', badgeText: '' }); refresh(); } });
  const toggleCampaign = useMutation({ mutationFn: (a: any) => api(`/admin/campaigns/${a.id}`, { method: 'PATCH', body: { isActive: !a.isActive } }), onSuccess: refresh });
  const delCampaign = useMutation({ mutationFn: (id: string) => api(`/admin/campaigns/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  const addPage = useMutation({ mutationFn: () => api('/admin/pages', { method: 'POST', body: pf }), onSuccess: () => { setPf({ slug: '', title: '', body: '' }); refresh(); } });
  const togglePage = useMutation({ mutationFn: (a: any) => api(`/admin/pages/${a.id}`, { method: 'PATCH', body: { isPublished: !a.isPublished } }), onSuccess: refresh });
  const delPage = useMutation({ mutationFn: (id: string) => api(`/admin/pages/${id}`, { method: 'DELETE' }), onSuccess: refresh });
  const saveSettings = useMutation({ mutationFn: () => api('/admin/settings', { method: 'PATCH', body: { values: sv } }), onSuccess: () => { setSf(null); refresh(); } });

  return (<div className="space-y-6">
    <section className="space-y-3">
      <h2 className="font-bold">{t('banners')}</h2>
      <form className={box + ' flex flex-wrap gap-2 items-end'} onSubmit={(e) => { e.preventDefault(); addBanner.mutate(); }}>
        <input required placeholder={t('title')} value={bf.title} onChange={(e) => setBf({ ...bf, title: e.target.value })} className={inp} />
        <input placeholder={t('subtitle')} value={bf.subtitle} onChange={(e) => setBf({ ...bf, subtitle: e.target.value })} className={inp} />
        <input placeholder={t('linkurl')} value={bf.linkUrl} onChange={(e) => setBf({ ...bf, linkUrl: e.target.value })} className={inp} />
        <button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold">{t('addbanner')}</button>
      </form>
      <div className="bg-white rounded-xl divide-y">{((banners.data as any[]) ?? []).map((b) => (
        <div key={b.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1">{b.title}{b.subtitle ? ` — ${b.subtitle}` : ''}</span>
          <span className={`text-xs rounded-full px-2 py-0.5 ${b.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{b.isActive ? t('active') : t('inactive')}</span>
          <button className="underline text-xs" onClick={() => toggleBanner.mutate(b)}>{b.isActive ? t('deactivate') : t('activate')}</button>
          <button className="underline text-xs text-red-600" onClick={() => delBanner.mutate(b.id)}>{t('remove')}</button></div>))}</div>
    </section>

    <section className="space-y-3">
      <h2 className="font-bold">{t('campaigns')}</h2>
      <form className={box + ' flex flex-wrap gap-2 items-end'} onSubmit={(e) => { e.preventDefault(); addCampaign.mutate(); }}>
        <input required placeholder={t('slug')} value={cf.slug} onChange={(e) => setCf({ ...cf, slug: e.target.value })} className={inp} />
        <input required placeholder={t('title')} value={cf.title} onChange={(e) => setCf({ ...cf, title: e.target.value })} className={inp} />
        <input placeholder={t('badge')} value={cf.badgeText} onChange={(e) => setCf({ ...cf, badgeText: e.target.value })} className={inp} />
        <button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold">{t('addcampaign')}</button>
      </form>
      <div className="bg-white rounded-xl divide-y">{((campaigns.data as any[]) ?? []).map((c) => (
        <div key={c.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1">{c.title}{c.badgeText ? ` — ${c.badgeText}` : ''}</span>
          <span className={`text-xs rounded-full px-2 py-0.5 ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{c.isActive ? t('active') : t('inactive')}</span>
          <button className="underline text-xs" onClick={() => toggleCampaign.mutate(c)}>{c.isActive ? t('deactivate') : t('activate')}</button>
          <button className="underline text-xs text-red-600" onClick={() => delCampaign.mutate(c.id)}>{t('remove')}</button></div>))}</div>
    </section>

    <section className="space-y-3">
      <h2 className="font-bold">{t('pagesadmin')}</h2>
      <form className={box + ' flex flex-wrap gap-2 items-end'} onSubmit={(e) => { e.preventDefault(); addPage.mutate(); }}>
        <input required placeholder={t('slug')} value={pf.slug} onChange={(e) => setPf({ ...pf, slug: e.target.value })} className={inp} />
        <input required placeholder={t('title')} value={pf.title} onChange={(e) => setPf({ ...pf, title: e.target.value })} className={inp} />
        <input required placeholder={t('body')} value={pf.body} onChange={(e) => setPf({ ...pf, body: e.target.value })} className={inp + ' min-w-64'} />
        <button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold">{t('addpage')}</button>
      </form>
      <div className="bg-white rounded-xl divide-y">{((pages.data as any[]) ?? []).map((p) => (
        <div key={p.id} className="p-3 flex items-center gap-3 text-sm"><span className="flex-1">/{p.slug} — {p.title}</span>
          <span className={`text-xs rounded-full px-2 py-0.5 ${p.isPublished ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{p.isPublished ? t('published') : t('draft')}</span>
          <button className="underline text-xs" onClick={() => togglePage.mutate(p)}>{p.isPublished ? t('unpublish') : t('publish')}</button>
          <button className="underline text-xs text-red-600" onClick={() => delPage.mutate(p.id)}>{t('remove')}</button></div>))}</div>
    </section>

    <section className="space-y-3">
      <h2 className="font-bold">{t('settingsadmin')}</h2>
      <form className={box + ' grid md:grid-cols-2 gap-2'} onSubmit={(e) => { e.preventDefault(); saveSettings.mutate(); }}>
        <label className="text-xs font-bold">{t('announcement')}<input value={sv.announcement} onChange={(e) => setSf({ ...sv, announcement: e.target.value })} className={inp + ' w-full mt-1'} /></label>
        <label className="text-xs font-bold">{t('taglinef')}<input value={sv.siteTagline} onChange={(e) => setSf({ ...sv, siteTagline: e.target.value })} className={inp + ' w-full mt-1'} /></label>
        <label className="text-xs font-bold">{t('supportemail')}<input value={sv.supportEmail} onChange={(e) => setSf({ ...sv, supportEmail: e.target.value })} className={inp + ' w-full mt-1'} /></label>
        <label className="text-xs font-bold">{t('freeship')}<input value={sv.freeShippingThreshold} onChange={(e) => setSf({ ...sv, freeShippingThreshold: e.target.value })} className={inp + ' w-full mt-1'} /></label>
        <button className="rounded-full bg-brand-500 text-white px-5 py-2 font-bold justify-self-start">{t('save')}</button>
      </form>
    </section>
  </div>);
}
