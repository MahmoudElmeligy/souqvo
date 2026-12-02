import { Prisma } from '@prisma/client';

/** Arabic-aware normalisation: same rules are applied in SQL (see NORM_SQL). */
export function normalizeText(s: string): string {
  return s.replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase().trim();
}
const norm = (expr: Prisma.Sql) =>
  Prisma.sql`lower(translate(regexp_replace(${expr}, '[\u064B-\u0652\u0640]', '', 'g'), 'أإآىة', 'ااايه'))`;

export const SORTS = ['newest', 'price_asc', 'price_desc', 'name'] as const;
export interface SearchParams { q?: string; category?: string; brand?: string; minPrice?: number; maxPrice?: number; inStock?: boolean; sort?: string; take: number; skip: number }

/** Returns the page of product ids (already filtered + sorted) and the total. */
export async function searchProductIds(prisma: { $queryRaw: any }, p: SearchParams): Promise<{ ids: string[]; total: number }> {
  const conds: Prisma.Sql[] = [Prisma.sql`p.status = 'APPROVED'`, Prisma.sql`p."deletedAt" IS NULL`];
  const words = p.q ? normalizeText(p.q).split(/\s+/).filter(Boolean).slice(0, 6) : [];
  for (const w of words) {
    const like = `%${w.replace(/[\\%_]/g, '\\$&')}%`;
    conds.push(Prisma.sql`${norm(Prisma.sql`(p.name || ' ' || coalesce(p.description,'') || ' ' || coalesce(b.name,'') || ' ' || coalesce(c.name,'') || ' ' || coalesce(c."nameAr",''))`)} LIKE ${like}`);
  }
  if (p.category) conds.push(Prisma.sql`(c.slug = ${p.category} OR pc.slug = ${p.category})`);
  if (p.brand) conds.push(Prisma.sql`b.slug = ${p.brand}`);
  if (p.minPrice !== undefined) conds.push(Prisma.sql`mp.min_price >= ${p.minPrice}`);
  if (p.maxPrice !== undefined) conds.push(Prisma.sql`mp.min_price <= ${p.maxPrice}`);
  if (p.inStock) conds.push(Prisma.sql`EXISTS (SELECT 1 FROM product_variants v JOIN inventory i ON i."variantId" = v.id WHERE v."productId" = p.id AND v."isActive" AND i.quantity - i.reserved > 0)`);
  const order =
    p.sort === 'price_asc' ? Prisma.sql`mp.min_price ASC NULLS LAST, p.id`
    : p.sort === 'price_desc' ? Prisma.sql`mp.min_price DESC NULLS LAST, p.id`
    : p.sort === 'name' ? Prisma.sql`p.name ASC, p.id`
    : Prisma.sql`p."createdAt" DESC, p.id`;
  const from = Prisma.sql`FROM products p
    JOIN categories c ON c.id = p."categoryId"
    LEFT JOIN categories pc ON pc.id = c."parentId"
    LEFT JOIN brands b ON b.id = p."brandId"
    LEFT JOIN (SELECT "productId", MIN(price) AS min_price FROM product_variants WHERE "isActive" GROUP BY "productId") mp ON mp."productId" = p.id
    WHERE ${Prisma.join(conds, ' AND ')}`;
  const rows: { id: string; total: bigint }[] = await prisma.$queryRaw(Prisma.sql`SELECT p.id, count(*) OVER () AS total ${from} ORDER BY ${order} LIMIT ${p.take} OFFSET ${p.skip}`);
  if (rows.length) return { ids: rows.map(r => r.id), total: Number(rows[0].total) };
  const c: { n: bigint }[] = await prisma.$queryRaw(Prisma.sql`SELECT count(*) AS n ${from}`);
  return { ids: [], total: Number(c[0].n) };
}
