import { useT } from '../lib/i18n';

/** True when the product only has Souqvo's generated placeholder artwork. */
export function isPlaceholder(img: any) {
  if (!img) return true;
  const credit = String(img.credit ?? '').toLowerCase();
  const url = String(img.url ?? '');
  return credit.includes('placeholder') || url.includes('/images/placeholder');
}

/**
 * A product image, or a deliberately plain tile when there is no real photo yet:
 * no broken-image feel, no coloured stand-in that reads as a design mistake.
 */
export default function ProductImage({ img, name, className = '' }: { img: any; name: string; className?: string }) {
  const t = useT();
  if (!isPlaceholder(img)) {
    return <img src={img.url} alt={name} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  }
  return (
    <div className={`h-full w-full bg-slate-50 flex flex-col items-center justify-center gap-2 text-center px-3 ${className}`} role="img" aria-label={name}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="h-9 w-9 text-slate-300" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="M4 17l5-4 4 3 3-2 4 3" />
      </svg>
      <span className="text-xs text-slate-400 leading-snug line-clamp-2">{name}</span>
      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-400">{t('nophoto')}</span>
    </div>
  );
}
