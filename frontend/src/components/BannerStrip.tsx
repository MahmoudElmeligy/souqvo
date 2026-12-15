import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

/** Active storefront banners managed from the admin dashboard. */
export default function BannerStrip() {
  const q = useQuery({ queryKey: ['banners'], queryFn: () => api('/banners') });
  const rows: any[] = (q.data as any[]) ?? [];
  const strip = rows.filter((b) => (b.position ?? 'HOME_STRIP') === 'HOME_STRIP').slice(0, 2);
  if (!strip.length) return null;
  return (
    <div className="bg-brand-900 text-white text-sm">
      <div className="mx-auto max-w-6xl px-4 py-2 flex flex-wrap items-center gap-x-6 gap-y-1">
        {strip.map((b) => (
          <span key={b.id} className="flex items-center gap-2">
            <span className="font-semibold">{b.title}</span>
            {b.subtitle && <span className="text-white/70">{b.subtitle}</span>}
            {b.linkUrl && <Link to={b.linkUrl} className="underline text-white/90">→</Link>}
          </span>
        ))}
      </div>
    </div>
  );
}
