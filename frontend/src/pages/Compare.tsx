import { useQueries } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api, money } from '../lib/api';
import { useT } from '../lib/i18n';
import { useCompare } from '../lib/compare';
import Stars from '../components/Stars';
export default function Compare() {
  const t = useT(); const { slugs, clear } = useCompare();
  const qs = useQueries({ queries: slugs.map((slug) => ({ queryKey: ['product', slug], queryFn: () => api(`/products/${slug}`) })) });
  const rv = useQueries({ queries: slugs.map((slug) => ({ queryKey: ['reviews', slug], queryFn: () => api(`/products/${slug}/reviews`) })) });
  const ps = qs.map((q) => q.data).filter(Boolean);
  if (slugs.length === 0) return <div className="mx-auto max-w-5xl px-4 py-8"><h1 className="text-2xl font-extrabold mb-4">{t('compare')}</h1><p className="text-slate-500">{t('nocompare')}</p></div>;
  const rows: [string, (p: any, i: number) => any][] = [
    ['price', (p) => { const v = p.variants[0]; return `${money(v.price)} ${t('egp')}`; }],
    ['category', (p) => p.category?.nameAr ?? p.category?.name],
    ['brandf', (p) => p.brand?.name ?? '—'],
    ['sellerf', (p) => p.seller?.store?.name ?? '—'],
    ['reviews', (p, i) => { const r = rv[i]?.data; return r ? <span className="inline-flex items-center gap-1"><Stars value={r.average} /> <span className="text-xs text-slate-500">({r.count})</span></span> : '—'; }],
    ['availability', (p) => { const a = p.variants.reduce((x: number, v: any) => x + (v.inventory ? v.inventory.quantity - v.inventory.reserved : 0), 0); return a > 0 ? `${t('instock')} (${a})` : t('outofstock'); }],
  ];
  return (<div className="mx-auto max-w-6xl px-4 py-8"><div className="flex items-center justify-between mb-6"><h1 className="text-2xl font-extrabold">{t('compare')}</h1><button onClick={clear} className="text-sm text-slate-500 underline">{t('clearcompare')}</button></div>
    <div className="overflow-x-auto"><table className="w-full bg-white rounded-xl text-sm"><thead><tr><th className="p-3 text-start">{t('product')}</th>
      {ps.map((p: any) => <th key={p.id} className="p-3 min-w-44"><Link to={`/products/${p.slug}`}><img src={p.images[0]?.url} alt="" className="h-28 w-full object-cover rounded-lg mb-2" /><span className="font-bold">{p.name}</span></Link></th>)}</tr></thead>
      <tbody>{rows.map(([k, fn]) => <tr key={k as string} className="border-t"><td className="p-3 text-slate-500">{t(k as string)}</td>{ps.map((p: any, i: number) => <td key={p.id} className="p-3">{fn(p, i)}</td>)}</tr>)}</tbody></table></div></div>);
}
