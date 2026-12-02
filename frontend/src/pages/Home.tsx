import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useLang, useT } from '../lib/i18n';
import ProductCard, { bestDeal } from '../components/ProductCard';
import { fetchAllProducts } from './Deals';
export default function Home() {
  const t = useT(); const lang = useLang((s) => s.lang);
  const cats = useQuery({ queryKey: ['cats'], queryFn: () => api('/categories') });
  const prods = useQuery({ queryKey: ['featured'], queryFn: () => api('/products?limit=8') });
  const dealsQ = useQuery({ queryKey: ['home-deals'], queryFn: fetchAllProducts });
  const deals = (dealsQ.data ?? []).filter((p: any) => bestDeal(p.variants))
    .sort((a: any, b: any) => (bestDeal(b.variants)?.pct ?? 0) - (bestDeal(a.variants)?.pct ?? 0)).slice(0, 4);
  return (<div>
    <section className="relative">
      <img src="/images/cat-electronics.jpg" alt="" className="h-72 md:h-96 w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-l from-brand-900/80 to-transparent flex items-center">
        <div className="mx-auto max-w-6xl w-full px-4 text-white">
          <h1 className="text-3xl md:text-5xl font-extrabold max-w-xl leading-tight">{t('tagline')}</h1>
          <Link to="/products" className="inline-block mt-6 rounded-full bg-brand-500 hover:bg-brand-600 px-8 py-3 font-bold">{t('shop')}</Link>
        </div>
      </div>
    </section>
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h2 className="text-2xl font-extrabold mb-4">{t('cats')}</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
        {(cats.data ?? []).map((c: any) => (
          <Link key={c.id} to={`/products?category=${c.slug}`} className="relative rounded-2xl overflow-hidden h-32 group">
            {c.imageUrl && <img src={c.imageUrl} alt="" className="h-full w-full object-cover group-hover:scale-105 transition" />}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white font-bold text-lg">{lang === 'ar' ? c.nameAr || c.name : c.name}</div>
          </Link>))}
      </div>
      {deals.length > 0 && <>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-extrabold">{t('deals')}</h2>
          <Link to="/deals" className="text-brand-600 font-semibold text-sm underline">{t('deals')}</Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5 mb-12">{deals.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
      </>}
      <h2 className="text-2xl font-extrabold mb-4">{t('featured')}</h2>
      {prods.isLoading ? <p>{t('load')}</p> : <div className="grid grid-cols-2 md:grid-cols-4 gap-5">{(prods.data?.items ?? []).map((p: any) => <ProductCard key={p.id} p={p} />)}</div>}
    </div></div>);
}
