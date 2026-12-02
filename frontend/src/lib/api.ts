import { create } from 'zustand';
const BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

interface AuthState { access: string | null; refresh: string | null; user: { id: string; email: string; roles: string[]; permissions: string[] } | null; set: (p: Partial<AuthState>) => void; logout: () => void }
const saved = JSON.parse(localStorage.getItem('souqvo-auth') || '{}');
export const useAuth = create<AuthState>((set) => ({
  access: saved.access ?? null, refresh: saved.refresh ?? null, user: saved.user ?? null,
  set: (p) => set((s) => { const n = { ...s, ...p }; localStorage.setItem('souqvo-auth', JSON.stringify({ access: n.access, refresh: n.refresh, user: n.user })); return n; }),
  logout: () => { localStorage.removeItem('souqvo-auth'); set({ access: null, refresh: null, user: null }); },
}));

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

let refreshing: Promise<boolean> | null = null;
async function tryRefresh(): Promise<boolean> {
  const { refresh, set, logout } = useAuth.getState();
  if (!refresh) return false;
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: refresh }) })
    .then(async (r) => { if (!r.ok) { logout(); return false; } const t = await r.json(); set({ access: t.accessToken, refresh: t.refreshToken }); return true; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}, retry = true): Promise<T> {
  const { access } = useAuth.getState();
  const res = await fetch(`${BASE}${path}`, {
    method: opts.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(access ? { Authorization: `Bearer ${access}` } : {}) },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  if (res.status === 401 && retry && access && (await tryRefresh())) return api<T>(path, opts, false);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, Array.isArray(data?.message) ? data.message.join(', ') : data?.message ?? res.statusText);
  return data as T;
}

export async function login(email: string, password: string) {
  const t = await api('/auth/login', { method: 'POST', body: { email, password } });
  useAuth.getState().set({ access: t.accessToken, refresh: t.refreshToken });
  const me = await api('/auth/me');
  useAuth.getState().set({ user: me });
  return me;
}
export const money = (n: number | string) => Number(n).toLocaleString('en-EG', { maximumFractionDigits: 2 });
