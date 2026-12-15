import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, money, useAuth } from '../lib/api';
import { useT } from '../lib/i18n';
import ProductImage from '../components/ProductImage';
import Stars from '../components/Stars';
import { useCompare } from '../lib/compare';
import { Empty, ErrorState, Loading } from '../components/States';
export default function ProductDetail() {
  const { slug } = useParams(); const t = useT(); const nav = useNavigate(); const qc = useQueryClient(); const user = useAuth((s) => s.user);
  const p = useQuery({ queryKey: ['product', slug], queryFn: () => api(`/products/${slug}`) });
  const [vid, setVid] = useState<string>(''); const [msg, setMsg] = useState('');
  const add = useMutation({
    mutationFn: (variantId: string) => api('/cart/items', { method: 'POST', body: { variantId, quantity: 1 } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cart'] }); setMsg(t('addtocart')); },
    onError: (e: any) => setMsg(e.message),
  });
  const rv = useQuery({ queryKey: ['reviews', slug], queryFn: () => api(`/products/${slug}/reviews`) });
  const wl = useQuery({ queryKey: ['wishlist'], queryFn: () => api('/wishlist'), enabled: !!user });
  const cmp = useCompare();
  const [rating, setRating] = useState(5); const [rtitle, setRtitle] = useState(''); const [rbody, setRbody] = useState(''); const [rmsg, setRmsg] = useState('');
  const wishMut = useMutation({ mutationFn: (inW: boolean) => api(`/wishlist/${p.data.id}`, { method: inW ? 'DELETE' : 'POST' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['wishlist'] }) });
  const reviewMut = useMutation({ mutationFn: () => api(`/products/${slug}/reviews`, { method: 'POST', body: { rating, title: rtitle || undefined, body: rbody } }),
    onSuccess: () => { setRmsg(t('reviewpending')); setRbody(''); setRtitle(''); }, onError: (e: any) => setRmsg(e.message) });
  if (p.isLoading) return (<div className="mx-auto max-w-3xl px-4 py-16"><Loading /></div>);
  if (p.isError || !p.data) {
    const status = (p.error as any)?.status;
    const missing = status === 404 || /not found|404/i.test(String((p.error as any)?.message ?? ''));
    return (<div className="mx-auto max-w-3xl px-4 py-16">
      {missing ? <Empty title={t('notfound')} hint={t('notfoundhint')} action={t('backtoshop')} to="/products" />
        : <ErrorState onRetry={() => p.refetch()} />}
    </div>);
  }
  const d = p.data;
  const inWish = (wl.data ?? []).some((w: any) => w.productId === d.id);
  const inCmp = cmp.slugs.includes(d.slug);
  const v = d.variants.find((x: any) => x.id === (vid || d.variants.find((y: any) => y.inventory && y.inventory.quantity - y.inventory.reserved > 0)?.id || d.variants[0].id));
  const avail = v?.inventory ? v.inventory.quantity - v.inventory.reserved : 0;
  return (<div className="mx-auto max-w-6xl px-4 py-8 grid md:grid-cols-2 gap-8">
    <div><div className="rounded-2xl overflow-hidden bg-slate-50 max-h-[520px] aspect-[4/3]"><ProductImage img={d.images[0]} name={d.name} /></div>
      <p className="text-[11px] text-slate-400 mt-2">{t('credit')}{d.images[0]?.credit}</p></div>
    <div>
      <p className="text-sm text-slate-500">{d.brand?.name} · {d.category?.name}</p>
      <h1 className="text-3xl font-extrabold mt-1">{d.name}</h1>
      <p className="text-3xl text-brand-600 font-extrabold mt-3">
        {money(v.price)} {t('egp')}
        {v.compareAtPrice != null && Number(v.compareAtPrice) > Number(v.price) && <>
          <span className="ms-3 text-lg font-normal text-slate-400 line-through">{money(v.compareAtPrice)} {t('egp')}</span>
          <span className="ms-2 rounded-full bg-rose-500 text-white text-sm font-bold px-2 py-0.5 align-middle">-{Math.round(((Number(v.compareAtPrice) - Number(v.price)) / Number(v.compareAtPrice)) * 100)}%</span>
        </>}
      </p>
      <p className="mt-4 text-slate-600 leading-relaxed">{(d.description || '').replace(' (بيانات تجريبية)', '')}</p>
      <p className="mt-4 text-sm font-semibold">{t('variant')}</p>
      <div className="flex flex-wrap gap-2 mt-2">{d.variants.map((x: any) => { const a = x.inventory ? x.inventory.quantity - x.inventory.reserved : 0; return (
        <button key={x.id} onClick={() => setVid(x.id)} className={`rounded-full border px-4 py-1.5 text-sm ${x.id === v.id ? 'bg-ink text-white' : 'bg-white'} ${a <= 0 ? 'opacity-50' : ''}`}>{x.name}</button>); })}</div>
      <p className={`mt-3 text-sm ${avail > 0 ? 'text-emerald-600' : 'text-red-500'}`}>{avail > 0 ? `${t('stock')}: ${avail}` : t('outofstock')}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button disabled={avail <= 0 || add.isPending} onClick={() => user ? add.mutate(v.id) : nav('/login')} className="rounded-full bg-brand-500 hover:bg-brand-600 disabled:bg-slate-300 text-white px-10 py-3 font-bold">{t('add')}</button>
        {user && <button onClick={() => wishMut.mutate(inWish)} className={`rounded-full border px-5 py-3 text-sm font-semibold ${inWish ? 'bg-rose-50 border-rose-300 text-rose-600' : ''}`}>{inWish ? '♥ ' + t('inwish') : '♡ ' + t('addwish')}</button>}
        <button onClick={() => cmp.toggle(d.slug)} className={`rounded-full border px-5 py-3 text-sm font-semibold ${inCmp ? 'bg-sky-50 border-sky-300 text-sky-700' : ''}`}>{inCmp ? t('incomapre') : t('addcompare')}</button>
        {inCmp && <button onClick={() => nav('/compare')} className="rounded-full bg-ink text-white px-5 py-3 text-sm font-semibold">{t('comparenow')}</button>}
      </div>
      {msg && <p className="mt-3 text-sm text-slate-600">{msg}</p>}
    </div>
    <section className="md:col-span-2 mt-4">
      <h2 className="text-xl font-extrabold flex items-center gap-2">{t('reviews')} {rv.data && <span className="inline-flex items-center gap-1"><Stars value={rv.data.average} /><span className="text-sm text-slate-500 font-normal">{rv.data.average} ({rv.data.count})</span></span>}</h2>
      <div className="mt-4 grid md:grid-cols-2 gap-4">
        <div className="space-y-3">{(rv.data?.reviews ?? []).length === 0 && <p className="text-sm text-slate-500">{t('noreviews')}</p>}
          {(rv.data?.reviews ?? []).map((r: any) => <div key={r.id} className="bg-white rounded-xl p-4"><div className="flex items-center gap-2"><Stars value={r.rating} /><b className="text-sm">{r.title}</b></div><p className="text-sm text-slate-600 mt-1">{r.body}</p><p className="text-[11px] text-slate-400 mt-1">{r.author} · {new Date(r.createdAt).toLocaleDateString()}</p></div>)}</div>
        {user && <form className="bg-white rounded-xl p-4 space-y-2 self-start" onSubmit={(e) => { e.preventDefault(); reviewMut.mutate(); }}>
          <h3 className="font-bold text-sm">{t('writereview')}</h3>
          <div className="flex gap-1">{[1, 2, 3, 4, 5].map((i) => <button type="button" key={i} onClick={() => setRating(i)} className={`text-2xl ${i <= rating ? 'text-amber-500' : 'text-slate-300'}`}>★</button>)}</div>
          <input value={rtitle} onChange={(e) => setRtitle(e.target.value)} aria-label={t('reviewtitle')} placeholder={t('reviewtitle')} className="w-full rounded-lg border px-3 py-2 text-sm" />
          <textarea required value={rbody} onChange={(e) => setRbody(e.target.value)} aria-label={t('reviewbody')} placeholder={t('reviewbody')} rows={3} className="w-full rounded-lg border px-3 py-2 text-sm" />
          <button disabled={reviewMut.isPending} className="rounded-full bg-ink text-white px-6 py-2 text-sm font-bold">{t('sendreview')}</button>
          {rmsg && <p className="text-xs text-slate-500">{rmsg}</p>}
        </form>}
      </div>
    </section></div>);
}
