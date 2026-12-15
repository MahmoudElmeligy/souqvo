import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import ProductCard from '../components/ProductCard';
import { Empty, ErrorState, Loading } from '../components/States';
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
    <div className="flex flex-wrap gap-3 items-end mb-6">
      <label className="text-xs text-slate-500">{t('sort')}<select className={inp + ' block'} value={sp.get('sort') || 'newest'} onChange={(e) => set('sort', e.target.value)}>
        {['newest', 'price_asc', 'price_desc', 'name'].map((s) => <option key={s} value={s}>{t(s)}</option>)}</select></label>
      <label className="text-xs text-slate-500">{t('brandf')}<select className={inp + ' block'} value={sp.get('brand') || ''} onChange={(e) => set('brand', e.target.value)}>
        <option value="">{t('any')}</option>{(facets.data?.brands ?? []).map((b: any) => <option key={b.slug} value={b.slug}>{b.name}</option>)}</select></label>
      <label className="text-xs text-slate-500">{t('minp')}<input type="number" className={inp + ' block w-28'} defaultValue={sp.get('minPrice') || ''} onBlur={(e) => set('minPrice', e.target.value)} /></label>
      <label className="text-xs text-slate-500">{t('maxp')}<input type="number" className={inp + ' block w-28'} defaultValue={sp.get('maxPrice') || ''} onBlur={(e) => set('maxPrice', e.target.value)} /></label>
      <label className="text-sm flex items-center gap-2 pb-2"><input type="checkbox" checked={sp.get('inStock') === 'true'} onChange={(e) => set('inStock', e.target.checked ? 'true' : '')} />{t('instock')}</label>
    </div>
    {res.isError ? <ErrorState onRetry={() => res.refetch()} /> : res.isLoading ? <Loading /> : res.data?.items.length === 0 ? <Empty title={t('noresults')} hint={t('emptytitle')} /> :
      <div className="grid grid-cols-2 md:grid-cols-4 gap-5">{res.data.items.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>}
    {pages > 1 && <div className="flex gap-2 justify-center mt-8">{Array.from({ length: pages }, (_, i) => i + 1).map((n) =>
      <button key={n} onClick={() => { const x = new URLSearchParams(sp); x.set('page', String(n)); setSp(x); }} className={`h-9 w-9 rounded-full text-sm ${n === page ? 'bg-ink text-white' : 'bg-white border'}`}>{n}</button>)}</div>}
  </div>);
}
