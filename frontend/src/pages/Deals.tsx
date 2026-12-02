import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import ProductCard, { bestDeal } from '../components/ProductCard';

export default function Deals() {
  const t = useT();
  const prods = useQuery({ queryKey: ['deals'], queryFn: () => api('/products?limit=100') });
  const items = (prods.data?.items ?? [])
    .filter((p: any) => bestDeal(p.variants))
    .sort((a: any, b: any) => (bestDeal(b.variants)?.pct ?? 0) - (bestDeal(a.variants)?.pct ?? 0));
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex items-end justify-between flex-wrap gap-2 mb-6">
        <div>
          <h1 className="text-3xl font-extrabold">{t('deals')}</h1>
          <p className="text-slate-500 mt-1">{t('dealsub')}</p>
        </div>
        <span className="rounded-full bg-rose-50 text-rose-600 border border-rose-200 text-sm font-semibold px-4 py-1.5">{t('dealends')}</span>
      </div>
      {prods.isLoading ? <p>{t('load')}</p> : items.length === 0 ? <p>{t('noresults')}</p> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {items.map((p: any) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
