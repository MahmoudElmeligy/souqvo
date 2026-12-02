import { Link } from 'react-router-dom';
import { money } from '../lib/api';
import { useT } from '../lib/i18n';
export default function ProductCard({ p }: { p: any }) {
  const t = useT();
  const prices = p.variants.map((v: any) => Number(v.price));
  const stock = p.variants.some((v: any) => v.inventory && v.inventory.quantity - v.inventory.reserved > 0);
  return (
    <Link to={`/products/${p.slug}`} className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition block">
      <div className="h-52 overflow-hidden bg-slate-100"><img src={p.images[0]?.url} alt={p.name} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition duration-300" /></div>
      <div className="p-4">
        <h3 className="font-semibold line-clamp-1">{p.name}</h3>
        <p className="text-brand-600 font-extrabold mt-1">{money(Math.min(...prices))} {t('egp')}</p>
        {!stock && <p className="text-xs text-red-500 mt-1">{t('outofstock')}</p>}
      </div>
    </Link>
  );
}
