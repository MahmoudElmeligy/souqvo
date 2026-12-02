import credits from '../lib/credits.json';
export default function Credits() {
  return (<div className="mx-auto max-w-3xl px-4 py-10"><h1 className="text-2xl font-extrabold mb-2">Image credits / حقوق الصور</h1>
    <p className="text-sm text-slate-600 mb-4">Photos are from Unsplash and Pexels, used under their free licenses. See each photo for its credit.</p>
    <ul className="space-y-1 text-sm">{Object.entries(credits as Record<string, { photographer: string; url: string }>).map(([k, v]) => <li key={k}>{k}: <a className="underline" href={v.url} target="_blank" rel="noreferrer">{v.photographer}</a></li>)}</ul></div>);
}
