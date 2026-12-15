import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, login } from '../lib/api';
import { useT } from '../lib/i18n';
const box = 'mx-auto max-w-md px-4 py-12';
const inp = 'w-full rounded-lg border px-3 py-2 bg-white';
export function Login() {
  const t = useT(); const nav = useNavigate(); const [email, setE] = useState(''); const [pw, setP] = useState(''); const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setErr(''); try { const me = await login(email, pw); nav(me.permissions.includes('orders:read_all') ? '/admin' : me.permissions.includes('products:manage_own') ? '/seller' : '/'); } catch (x: any) { setErr(x.message); } };
  const fill = (e: string) => { setE(e); setP('Demo@12345'); };
  return (<div className={box}><h1 className="text-2xl font-extrabold mb-6">{t('login')}</h1>
    <form onSubmit={submit} className="space-y-3"><input className={inp} type="email" aria-label={t('email')} placeholder={t('email')} value={email} onChange={(e) => setE(e.target.value)} required />
      <input className={inp} type="password" aria-label={t('password')} placeholder={t('password')} value={pw} onChange={(e) => setP(e.target.value)} required />
      {err && <p className="text-red-600 text-sm">{err}</p>}<button className="w-full rounded-full bg-ink text-white py-2.5 font-bold">{t('login')}</button></form>
    <p className="text-sm mt-4"><Link className="underline" to="/register">{t('register')}</Link></p>
    <div className="mt-8 rounded-xl bg-amber-50 border border-amber-200 p-4 text-sm"><p className="font-bold mb-2">{t('demoaccts')}</p>
      {[['customer@souqvo.demo', 'Customer']].map(([e, r]) => <button key={e} type="button" onClick={() => fill(e)} className="block underline">{r}: {e}</button>)}
      <p className="text-xs text-slate-500 mt-2">Password: Demo@12345</p></div></div>);
}
export function Register() {
  const t = useT(); const nav = useNavigate(); const [f, setF] = useState({ fullName: '', email: '', password: '' }); const [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setErr(''); try { await api('/auth/register', { method: 'POST', body: f }); await login(f.email, f.password); nav('/'); } catch (x: any) { setErr(x.message); } };
  return (<div className={box}><h1 className="text-2xl font-extrabold mb-6">{t('register')}</h1>
    <form onSubmit={submit} className="space-y-3"><input className={inp} aria-label={t('fullname')} placeholder={t('fullname')} value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} required />
      <input className={inp} type="email" aria-label={t('email')} placeholder={t('email')} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
      <input className={inp} type="password" aria-label={t('password')} placeholder={t('password')} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={8} />
      {err && <p className="text-red-600 text-sm">{err}</p>}<button className="w-full rounded-full bg-ink text-white py-2.5 font-bold">{t('register')}</button></form></div>);
}
