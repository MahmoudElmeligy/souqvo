import { useParams, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, money, useAuth } from '../lib/api';
import { useT } from '../lib/i18n';
export default function ProductDetail() {
  const { slug } = useParams(); const t = useT(); const nav = useNavigate(); const qc = useQueryClient(); const user = useAuth((s) => s.user);
  const p = useQuery({ queryKey: ['product', slug], queryFn: () => api(`/products/${slug}`) });
  const [vid, setVid] = useState<string>(''); const [msg, setMsg] = useState('');
  const add = useMutation({
    mutationFn: (variantId: string) => api('/cart/items', { method: 'POST', body: { variantId, quantity: 1 } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cart'] }); setMsg(t('addtocart')); },
    onError: (e: any) => setMsg(e.message),
  });
  if (p.isLoading) return <p className="p-8">{t('load')}</p>;
  if (!p.data) return <p className="p-8">{t('error')}</p>;
  const d = p.data; const v = d.variants.find((x: any) => x.id === (vid || d.variants.find((y: any) => y.inventory && y.inventory.quantity - y.inventory.reserved > 0)?.id || d.variants[0].id));
  const avail = v?.inventory ? v.inventory.quantity - v.inventory.reserved : 0;
  return (<div className="mx-auto max-w-6xl px-4 py-8 grid md:grid-cols-2 gap-8">
    <div><img src={d.images[0]?.url} alt={d.name} className="rounded-2xl w-full object-cover max-h-[520px]" />
      <p className="text-[11px] text-slate-400 mt-2">{t('credit')}{d.images[0]?.credit}</p></div>
    <div>
      <p className="text-sm text-slate-500">{d.brand?.name} · {d.category?.name}</p>
      <h1 className="text-3xl font-extrabold mt-1">{d.name}</h1>
      <p className="text-3xl text-brand-600 font-extrabold mt-3">{money(v.price)} {t('egp')}</p>
      <p className="mt-4 text-slate-600 leading-relaxed">{d.description}</p>
      <p className="mt-4 text-sm font-semibold">{t('variant')}</p>
      <div className="flex flex-wrap gap-2 mt-2">{d.variants.map((x: any) => { const a = x.inventory ? x.inventory.quantity - x.inventory.reserved : 0; return (
        <button key={x.id} onClick={() => setVid(x.id)} className={`rounded-full border px-4 py-1.5 text-sm ${x.id === v.id ? 'bg-ink text-white' : 'bg-white'} ${a <= 0 ? 'opacity-50' : ''}`}>{x.name}</button>); })}</div>
      <p className={`mt-3 text-sm ${avail > 0 ? 'text-emerald-600' : 'text-red-500'}`}>{avail > 0 ? `${t('stock')}: ${avail}` : t('outofstock')}</p>
      <button disabled={avail <= 0 || add.isPending} onClick={() => user ? add.mutate(v.id) : nav('/login')} className="mt-5 w-full md:w-auto rounded-full bg-brand-500 hover:bg-brand-600 disabled:bg-slate-300 text-white px-10 py-3 font-bold">{t('add')}</button>
      {msg && <p className="mt-3 text-sm text-slate-600">{msg}</p>}
    </div></div>);
}
