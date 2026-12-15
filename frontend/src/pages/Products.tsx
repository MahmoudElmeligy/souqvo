import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import ProductCard from '../components/ProductCard';
import { Empty, ErrorState, GridSkeleton } from '../components/States';
/** Page numbers worth showing: first, last and a couple around the current page. */
function pageWindow(pages: number, current: number) {
  const wanted = new Set<number>([1, pages, current - 1, current, current + 1]);
  const list = [...wanted].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const out: number[] = [];
  let prev = 0;
  for (const n of list) { if (n - prev > 1) out.push(0); out.push(n); prev = n; }
  return out;
}

export default function Products() {
  const t = useT(); const [sp, setSp] = useSearchParams();
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); n.delete('page'); setSp(n); };
  const page = Number(sp.get('page') || 1);
  const qs = sp.toString();
  const res = useQuery({ queryKey: ['products', qs], queryFn: () => api(`/products?${qs}`) });
  const facets = useQuery({ queryKey: ['facets'], queryFn: () => api('/search/facets') });
  const pages = res.data ? Math.max(1, Math.ceil(res.data.total / res.data.pageSize)) : 1;
  const inp = 'rounded-lg border px-3 py-2 text-sm bg-white';
  return (<div className="mx-auto max-w-6xl px-4 py-8">
    <h1 className="text-2xl font-extrabold mb-4">{t('all')}</h1>
    <div className="flex flex-wrap gap-3 items-end mb-6">
      <label className="text-xs text-slate-500">{t('sort')}<select className={inp + ' block'} value={sp.get('sort') || 'newest'} onChange={(e) => set('sort', e.target.value)}>
        {['newest', 'price_asc', 'price_desc', 'name'].map((s) => <option key={s} value={s}>{t(s)}</option>)}</select></label>
      <label className="text-xs text-slate-500">{t('brandf')}<select className={inp + ' block'} value={sp.get('brand') || ''} onChange={(e) => set('brand', e.target.value)}>
        <option value="">{t('any')}</option>{(facets.data?.brands ?? []).map((b: any) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></label>
      <label className="text-xs text-slate-500">{t('minp')}<input type="number" className={inp + ' block w-28'} defaultValue={sp.get('minPrice') || ''} onBlur={(e) => set('minPrice', e.target.value)} /></label>
      <label className="text-xs text-slate-500">{t('maxp')}<input type="number" className={inp + ' block w-28'} defaultValue={sp.get('maxPrice') || ''} onBlur={(e) => set('maxPrice', e.target.value)} /></label>
      <label className="text-sm flex items-center gap-2 pb-2"><input type="checkbox" checked={sp.get('inStock') === 'true'} onChange={(e) => set('inStock', e.target.checked ? 'true' : '')} />{t('instock')}</label>
    </div>
    {res.isError ? <ErrorState onRetry={() => res.refetch()} /> : res.isLoading ? <GridSkeleton count={8} /> : res.data?.items.length === 0 ? <Empty title={t('noresults')} hint={t('emptytitle')} /> :
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">{res.data.items.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>}
    {pages > 1 && <div className="flex flex-wrap gap-2 justify-center mt-8">
      <button onClick={() => { const x = new URLSearchParams(sp); x.set('page', String(Math.max(1, page - 1))); setSp(x); }} disabled={page === 1}
        className="h-9 px-3 rounded-full text-sm bg-white border disabled:opacity-40">‹</button>
      {pageWindow(pages, page).map((n, i) => n === 0
        ? <span key={`gap-${i}`} className="h-9 px-1 text-sm text-slate-400 self-center">…</span>
        : <button key={n} onClick={() => { const x = new URLSearchParams(sp); x.set('page', String(n)); setSp(x); }}
            className={`h-9 w-9 rounded-full text-sm ${n === page ? 'bg-ink text-white' : 'bg-white border'}`}>{n}</button>)}
      <button onClick={() => { const x = new URLSearchParams(sp); x.set('page', String(Math.min(pages, page + 1))); setSp(x); }} disabled={page === pages}
        className="h-9 px-3 rounded-full text-sm bg-white border disabled:opacity-40">›</button>
    </div>}
  </div>);
}
