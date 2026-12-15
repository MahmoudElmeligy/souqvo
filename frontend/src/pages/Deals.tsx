import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import { Empty, ErrorState, Loading } from '../components/States';
import ProductCard, { bestDeal } from '../components/ProductCard';

export async function fetchAllProducts(): Promise<any[]> {
  const first = await api('/products?limit=50&page=1');
  const pages = Math.ceil((first.total ?? 0) / 50);
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => api(`/products?limit=50&page=${i + 2}`)));
  return [first, ...rest].flatMap((r: any) => r.items ?? []);
}

export default function Deals() {
  const t = useT();
  const prods = useQuery({ queryKey: ['deals'], queryFn: fetchAllProducts });
  const items = (prods.data ?? [])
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
      {prods.isError ? <ErrorState onRetry={() => prods.refetch()} /> : prods.isLoading ? <Loading /> : items.length === 0 ? <Empty title={t('noresults')} /> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {items.map((p: any) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
