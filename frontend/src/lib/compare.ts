import { create } from 'zustand';
// Compare list lives in localStorage only: no account needed, max 4 products.
const saved: string[] = JSON.parse(localStorage.getItem('souqvo-compare') || '[]');
export const useCompare = create<{ slugs: string[]; toggle: (slug: string) => void; clear: () => void }>((set, get) => ({
  slugs: saved,
  toggle: (slug) => { const cur = get().slugs; const next = cur.includes(slug) ? cur.filter((s) => s !== slug) : cur.length >= 4 ? cur : [...cur, slug]; localStorage.setItem('souqvo-compare', JSON.stringify(next)); set({ slugs: next }); },
  clear: () => { localStorage.removeItem('souqvo-compare'); set({ slugs: [] }); },
}));
