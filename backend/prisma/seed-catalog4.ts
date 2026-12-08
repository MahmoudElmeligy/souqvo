/** Catalog growth from JSON batches in prisma/catalog-data/*.json. Idempotent: existing slugs are skipped. Images are stock photos (Unsplash) or generated placeholder artwork; credits in docs/IMAGE-CREDITS.md. */
import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import credits from './credits.json';
type Credit = { photographer: string; url: string; source?: string; license?: string };
const cr = credits as Record<string, Credit>;
const PLACEHOLDER = 'Souqvo placeholder illustration (not the actual product)';
const credit = (k: string) => {
  const c = cr[k];
  if (!c || c.source === 'placeholder') return PLACEHOLDER;
  if (c.source) return `${c.photographer} / ${c.source}${c.license ? `, ${c.license}` : ''}${c.url ? ` (${c.url})` : ''}`;
  return `${c.photographer} / Unsplash (${c.url})`;
};
const prisma = new PrismaClient();
export async function seedCatalog4() {
  const dir = path.join(__dirname, 'catalog-data');
  if (!fs.existsSync(dir)) return;
  const sellers = Object.fromEntries((await prisma.seller.findMany({ include: { store: true } })).map((s) => [s.store?.slug, s.id]));
  const cats: Record<string, string> = {};
  for (const c of await prisma.category.findMany()) cats[c.slug] = c.id;
  const brands: Record<string, string> = {};
  for (const b of await prisma.brand.findMany()) brands[b.slug] = b.id;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const P: any[] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    for (const p of P) {
      if (await prisma.product.findUnique({ where: { slug: p.slug } })) continue;
      await prisma.product.create({ data: {
        sellerId: sellers[p.s], categoryId: cats[p.c], brandId: p.b ? brands[p.b] : null, name: p.name, slug: p.slug, description: p.desc, status: 'APPROVED',
        images: { create: [{ url: `/images/${p.img}.jpg`, alt: p.name, credit: credit(p.img) }] },
        variants: { create: [{ sku: `${p.slug}-1`.toUpperCase(), name: 'Standard', price: p.price, compareAtPrice: p.cap ?? null, inventory: { create: { quantity: p.stock } } }] },
      } });
    }
  }
  console.log('catalog4 seeded:', await prisma.product.count());
}
