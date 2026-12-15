import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useT } from '../lib/i18n';

export default function PageView() {
  const { slug } = useParams();
  const t = useT();
  const q = useQuery({ queryKey: ['page', slug], queryFn: () => api(`/pages/${slug}`), retry: false });
  if (q.isLoading) return <div className="mx-auto max-w-3xl px-4 py-10 text-sm text-slate-500">{t('load')}</div>;
  if (q.error) return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-extrabold mb-3">{t('pagenotfound')}</h1>
      <Link to="/" className="underline text-sm">{t('back')}</Link>
    </div>
  );
  const p: any = q.data;
  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold mb-4">{p.title}</h1>
      <div className="space-y-3 text-slate-700 leading-relaxed">
        {String(p.body).split('\n').filter(Boolean).map((line, i) => <p key={i}>{line}</p>)}
      </div>
    </article>
  );
}
