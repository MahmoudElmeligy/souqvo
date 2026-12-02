import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { api, useAuth } from '../lib/api';
import { useLang, useT } from '../lib/i18n';

export default function Layout() {
  const t = useT(); const { toggle } = useLang(); const nav = useNavigate();
  const { user, logout } = useAuth(); const [q, setQ] = useState('');
  const cart = useQuery({ queryKey: ['cart'], queryFn: () => api('/cart'), enabled: !!user });
  const count = (cart.data?.items ?? []).reduce((a: number, i: any) => a + i.quantity, 0);
  const isSeller = user?.permissions.includes('products:manage_own');
  const isAdmin = user?.permissions.includes('orders:read_all');
  const isDelivery = user?.permissions.includes('shipments:manage');
  const notif = useQuery({ queryKey: ['notif-count'], queryFn: () => api('/notifications'), enabled: !!user, refetchInterval: 60000 });
  const unread = notif.data?.unread ?? 0;
  return (
    <div className="min-h-screen flex flex-col">
      <div className="bg-ink text-white text-xs text-center py-1.5 px-2">{t('demo')}</div>
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b">
        <div className="mx-auto max-w-6xl flex items-center gap-3 px-4 py-3">
          <Link to="/" className="text-2xl font-extrabold text-brand-600">{t('brand')}</Link>
          <form className="flex-1" onSubmit={(e) => { e.preventDefault(); nav(`/products?q=${encodeURIComponent(q)}`); }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} className="w-full rounded-full border px-4 py-2 text-sm" placeholder={t('search')} />
          </form>
          {user && <Link to="/notifications" className="relative font-semibold text-sm">🔔{unread > 0 && <span className="ms-0.5 rounded-full bg-rose-500 text-white text-xs px-1.5 py-0.5">{unread}</span>}</Link>}
          <Link to="/cart" className="relative font-semibold text-sm">{t('cart')}{count > 0 && <span className="ms-1 rounded-full bg-brand-500 text-white text-xs px-2 py-0.5">{count}</span>}</Link>
          <button onClick={toggle} className="text-sm font-semibold text-slate-600">{t('lang')}</button>
        </div>
        <nav className="mx-auto max-w-6xl px-4 pb-2 flex gap-4 text-sm text-slate-600 overflow-x-auto">
          <Link to="/products">{t('all')}</Link>
          <Link to="/deals" className="text-rose-600 font-semibold">{t('deals')}</Link>
          <Link to="/brands">{t('brands')}</Link>
          <Link to="/stores">{t('stores')}</Link>
          {user && <Link to="/orders">{t('orders')}</Link>}
          {user && <Link to="/wishlist">{t('wishlist')}</Link>}
          {user && <Link to="/support">{t('support')}</Link>}
          {isSeller && <Link to="/seller">{t('seller')}</Link>}
          {isAdmin && <Link to="/admin">{t('admin')}</Link>}
          {isDelivery && <Link to="/delivery">{t('delivery')}</Link>}
          <span className="flex-1" />
          {user ? <button onClick={() => { logout(); nav('/'); }}>{t('logout')} ({user.email})</button> : <><Link to="/login">{t('login')}</Link><Link to="/register">{t('register')}</Link></>}
        </nav>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t bg-white text-xs text-slate-500 text-center py-6 px-4">
        Souqvo (سوقفو) — {t('demo')} · <Link className="underline" to="/credits">Image credits</Link>
      </footer>
    </div>
  );
}
