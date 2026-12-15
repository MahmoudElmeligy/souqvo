import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';
import { Empty, ErrorState, Loading } from '../components/States';
import ProductCard from '../components/ProductCard';

export function Stores() {
  const t = useT();
  const stores = useQuery({ queryKey: ['stores'], queryFn: () => api('/stores') });
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold mb-8">{t('stores')}</h1>
      {stores.isError ? <ErrorState onRetry={() => stores.refetch()} /> : stores.isLoading ? <Loading /> : (stores.data ?? []).length === 0 ? <Empty title={t('nostores')} /> : (
        <div className="grid md:grid-cols-3 gap-5">
          {(stores.data ?? []).map((s: any) => (
            <Link key={s.slug} to={`/stores/${s.slug}`} className="bg-white rounded-2xl shadow-sm hover:shadow-lg transition p-6 block">
              <div className="flex items-center gap-3">{s.logoUrl && <img src={s.logoUrl} alt="" className="h-10 w-10 rounded-full object-cover border" />}<p className="font-extrabold text-lg">{s.name}</p></div>
              <p className="text-sm text-slate-500 mt-2 line-clamp-2">{s.description}</p>
              <p className="text-sm text-brand-600 font-semibold mt-3">{s.products} {t('productcount')} · {t('visitstore')}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function Storefront() {
  const t = useT();
  const { slug } = useParams();
  const q = useQuery({ queryKey: ['store', slug], queryFn: () => api(`/stores/${slug}`) });
  if (q.isLoading) return <div className="mx-auto max-w-6xl px-4 py-10">{t('load')}</div>;
  if (q.isError || !q.data) return <div className="mx-auto max-w-6xl px-4 py-10"><ErrorState onRetry={() => q.refetch()} /></div>;
  const { store, products } = q.data;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {store.bannerUrl && <img src={store.bannerUrl} alt="" className="w-full h-40 md:h-56 object-cover rounded-2xl mb-4" />}
      <div className="bg-gradient-to-l from-brand-50 to-white rounded-2xl p-8 mb-8">
        <div className="flex items-center gap-4">
          {store.logoUrl && <img src={store.logoUrl} alt="" className="h-16 w-16 rounded-full object-cover border" />}
          <h1 className="text-3xl font-extrabold" style={store.themeColor ? { color: store.themeColor } : undefined}>{store.name}</h1>
        </div>
        {store.description && <p className="text-slate-600 mt-2 max-w-2xl">{store.description}</p>}
        <p className="text-sm text-slate-400 mt-3">{products.length} {t('productcount')}</p>
      </div>
      {products.length === 0 ? <Empty title={t('noresults')} /> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {products.map((p: any) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  );
}
