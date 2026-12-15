import { Link } from 'react-router-dom';
import { useT } from '../lib/i18n';

/** One consistent set of loading / empty / error states, so no page renders a blank box. */

export function Loading({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="flex items-center gap-3 py-10 text-sm text-slate-400" role="status" aria-live="polite">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-brand-500" aria-hidden="true" />
      {label ?? t('load')}
    </div>
  );
}

export function Empty({ title, hint, action, to }: { title: string; hint?: string; action?: string; to?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18" />
      </svg>
      <p className="mt-3 font-bold text-slate-700">{title}</p>
      {hint && <p className="mt-1 text-sm text-slate-400">{hint}</p>}
      {action && to && <Link to={to} className="mt-4 inline-block rounded-full bg-ink px-5 py-2 text-sm font-bold text-white">{action}</Link>}
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const t = useT();
  return (
    <div className="rounded-2xl border border-rose-100 bg-rose-50 px-6 py-10 text-center" role="alert">
      <p className="font-bold text-rose-700">{t('error')}</p>
      <p className="mt-1 text-sm text-rose-600">{message ?? t('tryagain')}</p>
      {onRetry && <button onClick={onRetry} className="mt-4 rounded-full bg-rose-600 px-5 py-2 text-sm font-bold text-white">{t('retry')}</button>}
    </div>
  );
}
