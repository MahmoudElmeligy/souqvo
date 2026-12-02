import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';

export default function Brands() {
  const t = useT();
  const brands = useQuery({ queryKey: ['brands'], queryFn: () => api('/brands') });
  const items = (brands.data ?? []).filter((b: any) => b.products > 0);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold mb-2">{t('brands')}</h1>
      <p className="text-slate-500 mb-8">{t('shopby')}</p>
      {brands.isLoading ? <p>{t('load')}</p> : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {items.map((b: any) => (
            <Link key={b.id} to={`/products?brand=${b.slug}`} className="bg-white rounded-2xl shadow-sm hover:shadow-lg transition p-6 text-center block">
              <p className="font-extrabold text-lg">{b.name}</p>
              <p className="text-sm text-slate-400 mt-1">{b.products} {t('productcount')}</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
