import { useLang, useT } from '../lib/i18n';
import credits from '../lib/credits.json';
const products = [
  {k:'headphones',img:'p-headphones',price:1899},{k:'smartwatch',img:'p-smartwatch',price:2450},{k:'sneakers',img:'p-sneakers',price:1250},
  {k:'coffee',img:'p-coffee',price:3200},{k:'yoga',img:'p-yoga',price:380},{k:'sunglasses',img:'p-sunglasses',price:640},
] as const;
export default function Home(){
  const t=useT(); const {toggle}=useLang(); const c=credits as Record<string,{photographer:string;url:string}>;
  return (<div>
    <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b">
      <div className="mx-auto max-w-6xl flex items-center gap-4 px-4 py-3">
        <span className="text-2xl font-extrabold text-brand-600">{t('brand')}</span>
        <input className="flex-1 rounded-full border px-4 py-2 text-sm" placeholder={t('search')}/>
        <button onClick={toggle} className="text-sm font-semibold text-slate-600">{t('lang')}</button>
      </div></header>
    <section className="relative">
      <img src="/images/cat-electronics.jpg" alt="" className="h-72 md:h-96 w-full object-cover"/>
      <div className="absolute inset-0 bg-gradient-to-l from-brand-900/80 to-transparent flex items-center">
        <div className="mx-auto max-w-6xl w-full px-4 text-white"><h1 className="text-3xl md:text-5xl font-extrabold max-w-xl leading-tight">{t('tagline')}</h1>
        <button className="mt-6 rounded-full bg-brand-500 hover:bg-brand-600 px-8 py-3 font-bold">{t('shop')}</button></div></div>
    </section>
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h2 className="text-2xl font-extrabold mb-1">{t('featured')}</h2><p className="text-xs text-slate-500 mb-6">{t('demo')}</p>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
        {products.map(p=>(<article key={p.k} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition">
          <img src={`/images/${p.img}.jpg`} alt={t(p.k)} className="h-52 w-full object-cover" loading="lazy"/>
          <div className="p-4"><h3 className="font-semibold">{t(p.k)}</h3><p className="text-brand-600 font-extrabold mt-1">{p.price} {t('egp')}</p>
          <a href={c[p.img]?.url} target="_blank" rel="noreferrer" className="block text-[11px] text-slate-400 mt-1">{t('credit')}{c[p.img]?.photographer} / Unsplash</a>
          <button className="mt-3 w-full rounded-full bg-ink text-white py-2 text-sm">{t('add')}</button></div></article>))}
      </div></main></div>);
}
