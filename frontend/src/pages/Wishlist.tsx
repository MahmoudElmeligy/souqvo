import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { Empty, ErrorState, Loading } from '../components/States';
export default function Wishlist() {
  const t = useT(); const qc = useQueryClient();
  const w = useQuery({ queryKey: ['wishlist'], queryFn: () => api('/wishlist') });
  const rm = useMutation({ mutationFn: (pid: string) => api(`/wishlist/${pid}`, { method: 'DELETE' }), onSuccess: () => qc.invalidateQueries({ queryKey: ['wishlist'] }) });
  const items = w.data ?? [];
  return (<div className="mx-auto max-w-5xl px-4 py-8"><h1 className="text-2xl font-extrabold mb-6">{t('wishlist')}</h1>
    {w.isError && <ErrorState onRetry={() => w.refetch()} />}
    {w.isLoading && <Loading />}
    {!w.isLoading && !w.isError && items.length === 0 && <Empty title={t('nowish')} action={t('shop')} to="/products" />}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">{items.map((i: any) => (
      <div key={i.productId} className="bg-white rounded-xl overflow-hidden">
        <Link to={`/products/${i.slug}`}><img src={i.image} alt={i.name} className="w-full h-40 object-cover" loading="lazy" decoding="async" /></Link>
        <div className="p-3"><Link to={`/products/${i.slug}`} className="font-bold text-sm line-clamp-1">{i.name}</Link>
          <p className="text-xs text-slate-500">{i.category}{i.brand ? ` · ${i.brand}` : ''}</p>
          <p className="text-brand-600 font-extrabold mt-1">{i.price != null ? `${money(i.price)} ${t('egp')}` : ''}</p>
          <div className="flex items-center justify-between mt-2">
            <span className={`text-xs ${i.inStock ? 'text-emerald-600' : 'text-red-500'}`}>{i.inStock ? t('instock') : t('outofstock')}</span>
            <button onClick={() => rm.mutate(i.productId)} className="text-xs text-slate-400 hover:text-red-500">{t('remove')}</button>
          </div></div></div>))}</div></div>);
}
