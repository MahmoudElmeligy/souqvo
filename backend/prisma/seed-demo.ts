/**
 * Synthetic demo data for the free live demo. Not real people, not real stores.
 * Demo passwords are public on purpose (they are in the README) and the demo has no real money or real data.
 * Photos: Unsplash (see docs/IMAGE-CREDITS.md); each image row stores its credit.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import credits from './credits.json';
import { seedRbac } from './seed';
const prisma = new PrismaClient();
const DEMO_PW = 'Demo@12345';
const cr = credits as Record<string, { photographer: string; url: string }>;
const credit = (k: string) => `${cr[k].photographer} / Unsplash (${cr[k].url})`;

async function user(email: string, fullName: string, role: string) {
  const u = await prisma.user.upsert({ where: { email }, update: {}, create: { email, fullName, passwordHash: await argon2.hash(DEMO_PW), emailVerified: true } });
  const r = await prisma.role.findUniqueOrThrow({ where: { name: role } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: u.id, roleId: r.id } }, update: {}, create: { userId: u.id, roleId: r.id } });
  return u;
}
async function main() {
  await seedRbac();
  await user('admin@souqvo.demo', 'مدير سوقفو (تجريبي)', 'ADMIN');
  await user('customer@souqvo.demo', 'عميل تجريبي', 'CUSTOMER');
  const stores = [
    { email: 'seller1@souqvo.demo', name: 'متجر التقنية', slug: 'tech-demo', rate: 10 },
    { email: 'seller2@souqvo.demo', name: 'متجر الحياة', slug: 'life-demo', rate: 12 },
  ];
  const sellers: Record<string, string> = {};
  for (const s of stores) {
    const u = await user(s.email, s.name, 'SELLER');
    const sel = await prisma.seller.upsert({ where: { userId: u.id }, update: {}, create: { userId: u.id, businessName: s.name, status: 'APPROVED', approvedAt: new Date(), commissionRate: s.rate, store: { create: { name: s.name, slug: s.slug } } } });
    sellers[s.slug] = sel.id;
  }
  const cats: Record<string, string> = {};
  const mkCat = async (slug: string, name: string, nameAr: string, img?: string) => {
    const c = await prisma.category.upsert({ where: { slug }, update: {}, create: { slug, name, nameAr, imageUrl: img ? `/images/${img}.jpg` : undefined, imageCredit: img ? credit(img) : undefined } });
    cats[slug] = c.id;
  };
  await mkCat('electronics', 'Electronics', 'إلكترونيات', 'cat-electronics');
  await mkCat('fashion', 'Fashion', 'أزياء', 'p-sneakers');
  await mkCat('home', 'Home & Kitchen', 'المنزل والمطبخ', 'p-coffee');
  await mkCat('sports', 'Sports', 'رياضة', 'p-yoga');
  const brands: Record<string, string> = {};
  for (const [slug, name] of [['soundly', 'Soundly'], ['urbanstep', 'UrbanStep'], ['brewmate', 'BrewMate'], ['flexa', 'Flexa']]) {
    brands[slug] = (await prisma.brand.upsert({ where: { slug }, update: {}, create: { slug, name } })).id;
  }
  const P = [
    { s: 'tech-demo', c: 'electronics', b: 'soundly', slug: 'wireless-headphones', name: 'سماعات لاسلكية Soundly', img: 'p-headphones', desc: 'سماعات بلوتوث بعزل ضوضاء وبطارية تدوم 30 ساعة. (بيانات تجريبية)', v: [['Black', 1899, 25], ['White', 1949, 12]] },
    { s: 'tech-demo', c: 'electronics', b: 'soundly', slug: 'smart-watch', name: 'ساعة ذكية Soundly', img: 'p-smartwatch', desc: 'ساعة ذكية لتتبع النشاط والنوم مع شاشة AMOLED. (بيانات تجريبية)', v: [['44mm', 2450, 15]] },
    { s: 'life-demo', c: 'fashion', b: 'urbanstep', slug: 'white-sneakers', name: 'حذاء رياضي أبيض UrbanStep', img: 'p-sneakers', desc: 'حذاء خفيف ومريح للاستخدام اليومي. (بيانات تجريبية)', v: [['42', 1250, 10], ['43', 1250, 8], ['44', 1250, 0]] },
    { s: 'life-demo', c: 'fashion', b: null, slug: 'sunglasses', name: 'نظارة شمسية عصرية', img: 'p-sunglasses', desc: 'عدسات بحماية UV400. (بيانات تجريبية)', v: [['Black', 640, 30]] },
    { s: 'life-demo', c: 'home', b: 'brewmate', slug: 'espresso-machine', name: 'ماكينة إسبريسو BrewMate', img: 'p-coffee', desc: 'ماكينة قهوة بضغط 15 بار. (بيانات تجريبية)', v: [['Steel', 3200, 6]] },
    { s: 'life-demo', c: 'sports', b: 'flexa', slug: 'yoga-mat', name: 'سجادة يوجا Flexa', img: 'p-yoga', desc: 'سجادة مانعة للانزلاق بسمك 6 مم. (بيانات تجريبية)', v: [['Teal', 380, 40]] },
  ];
  for (const p of P) {
    if (await prisma.product.findUnique({ where: { slug: p.slug } })) continue;
    await prisma.product.create({ data: {
      sellerId: sellers[p.s], categoryId: cats[p.c], brandId: p.b ? brands[p.b] : null, name: p.name, slug: p.slug, description: p.desc, status: 'APPROVED',
      images: { create: [{ url: `/images/${p.img}.jpg`, alt: p.name, credit: credit(p.img) }] },
      variants: { create: p.v.map(([n, price, stock]: any, i) => ({ sku: `${p.slug}-${i + 1}`.toUpperCase(), name: n, price, inventory: { create: { quantity: stock } } })) },
    } });
  }
  console.log('demo seed done');
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
