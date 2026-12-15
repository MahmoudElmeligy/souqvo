import { Link } from 'react-router-dom';
import { money } from '../lib/api';
import { useT } from '../lib/i18n';
import ProductImage from './ProductImage';
export function bestDeal(variants: any[]) {
  let best: { price: number; cap: number; pct: number } | null = null;
  for (const v of variants) {
    const price = Number(v.price);
    const cap = v.compareAtPrice != null ? Number(v.compareAtPrice) : null;
    if (cap != null && cap > price) {
      const pct = Math.round(((cap - price) / cap) * 100);
      if (!best || pct > best.pct) best = { price, cap, pct };
    }
  }
  return best;
}

export default function ProductCard({ p }: { p: any }) {
  const t = useT();
  const prices = p.variants.map((v: any) => Number(v.price));
  const stock = p.variants.some((v: any) => v.inventory && v.inventory.quantity - v.inventory.reserved > 0);
  const deal = bestDeal(p.variants);
  return (
    <Link to={`/products/${p.slug}`} className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition block">
      <div className="relative h-52 overflow-hidden bg-slate-100">
        <div className="h-full w-full group-hover:scale-105 transition duration-300"><ProductImage img={p.images[0]} name={p.name} /></div>
        {deal && <span className="absolute top-2 start-2 rounded-full bg-rose-500 text-white text-xs font-bold px-2 py-1">-{deal.pct}%</span>}
      </div>
      <div className="p-4">
        <h3 className="font-semibold line-clamp-1">{p.name}</h3>
        <p className="text-brand-600 font-extrabold mt-1">
          {money(Math.min(...prices))} {t('egp')}
          {deal && <span className="ms-2 text-sm font-normal text-slate-400 line-through">{money(deal.cap)}</span>}
        </p>
        {!stock && <p className="text-xs text-red-500 mt-1">{t('outofstock')}</p>}
      </div>
    </Link>
  );
}
