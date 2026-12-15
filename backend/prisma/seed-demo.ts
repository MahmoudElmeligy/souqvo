/**
 * Synthetic demo data for the free live demo. Not real people, not real stores.
 * Public demo accounts: the customer is usable by anyone; seller and admin accounts are read-only (enforced in JwtAuthGuard). No real money or real data.
 * Photos: Unsplash (see docs/IMAGE-CREDITS.md); each image row stores its credit.
 */
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import credits from './credits.json';
import { seedRbac } from './seed';
import { seedCatalog2 } from './seed-catalog2';
import { seedCatalog3 } from './seed-catalog3';
import { seedCatalog4 } from './seed-catalog4';
const prisma = new PrismaClient();
const DEMO_PW = 'Demo@12345';
const cr = credits as Record<string, { photographer: string; url: string }>;
const credit = (k: string) => { const c = cr[k]; const src = c.url.includes('pexels.com') ? 'Pexels' : 'Unsplash'; return `${c.photographer} / ${src} (${c.url})`; };

async function user(email: string, fullName: string, role: string) {
  const u = await prisma.user.upsert({ where: { email }, update: {}, create: { email, fullName, passwordHash: await argon2.hash(DEMO_PW), emailVerified: true } });
  const r = await prisma.role.findUniqueOrThrow({ where: { name: role } });
  await prisma.userRole.upsert({ where: { userId_roleId: { userId: u.id, roleId: r.id } }, update: {}, create: { userId: u.id, roleId: r.id } });
  return u;
}
async function main() {
  await seedRbac();
  const adminU = await user('admin@souqvo.demo', 'مدير سوقفو (تجريبي)', 'ADMIN');
  for (const extra of ['FINANCE_MANAGER', 'SUPPORT_AGENT', 'DELIVERY_MANAGER']) { // demo admin wears every hat so reviewers can open every dashboard
    const r = await prisma.role.findUniqueOrThrow({ where: { name: extra } });
    await prisma.userRole.upsert({ where: { userId_roleId: { userId: adminU.id, roleId: r.id } }, update: {}, create: { userId: adminU.id, roleId: r.id } });
  }
  await user('customer@souqvo.demo', 'عميل تجريبي', 'CUSTOMER');
  // Test-only staff login for the browser suite: the public demo staff accounts are
  // blocked from PII reads (delivery board included), so the board needs its own user.
  if (process.env.NODE_ENV === 'test') {
    const pw = 'Test@12345';
    const t = await prisma.user.upsert({ where: { email: 'delivery@souqvo.test' }, update: {}, create: { email: 'delivery@souqvo.test', fullName: 'Test Delivery', passwordHash: await argon2.hash(pw), emailVerified: true } });
    for (const name of ['DELIVERY_MANAGER']) {
      const r = await prisma.role.findUniqueOrThrow({ where: { name } });
      await prisma.userRole.upsert({ where: { userId_roleId: { userId: t.id, roleId: r.id } }, update: {}, create: { userId: t.id, roleId: r.id } });
    }
  }
  const stores = [
    { email: 'seller1@souqvo.demo', name: 'متجر التقنية', slug: 'tech-demo', rate: 10, desc: 'كل ما يخص التقنية: إلكترونيات وملحقاتها ومعدات القيمنج.' },
    { email: 'seller2@souqvo.demo', name: 'متجر الحياة', slug: 'life-demo', rate: 12, desc: 'أزياء ومستلزمات المنزل والرياضة والجمال ليومك كله.' },
  ];
  const sellers: Record<string, string> = {};
  for (const s of stores) {
    const u = await user(s.email, s.name, 'SELLER');
    const sel = await prisma.seller.upsert({ where: { userId: u.id }, update: {}, create: { userId: u.id, businessName: s.name, status: 'APPROVED', approvedAt: new Date(), commissionRate: s.rate, store: { create: { name: s.name, slug: s.slug, description: s.desc } } } });
    await prisma.store.update({ where: { slug: s.slug }, data: { description: s.desc } });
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
  await mkCat('beauty', 'Beauty', 'الجمال والعناية', 'p-cream');
  const brands: Record<string, string> = {};
  for (const [slug, name] of [['soundly', 'Soundly'], ['urbanstep', 'UrbanStep'], ['brewmate', 'BrewMate'], ['flexa', 'Flexa'], ['voltcore', 'VoltCore'], ['casanour', 'CasaNour'], ['fitpro', 'FitPro'], ['glowlab', 'GlowLab'], ['lenscraft', 'LensCraft'], ['denimandco', 'Denim & Co']]) {
    brands[slug] = (await prisma.brand.upsert({ where: { slug }, update: {}, create: { slug, name } })).id;
  }
  // Third seller so the marketplace really is multi-vendor.
  {
    const u3 = await user('seller3@souqvo.demo', 'متجر روزا', 'SELLER');
    const sel3 = await prisma.seller.upsert({ where: { userId: u3.id }, update: {}, create: { userId: u3.id, businessName: 'متجر روزا', status: 'APPROVED', approvedAt: new Date(), commissionRate: 15, store: { create: { name: 'متجر روزا', slug: 'rosa-demo', description: 'أحدث صيحات الأزياء النسائية والإكسسوارات.' } } } });
    await prisma.store.update({ where: { slug: 'rosa-demo' }, data: { description: 'أحدث صيحات الأزياء النسائية والإكسسوارات.' } });
    sellers['rosa-demo'] = sel3.id;
  }
  const P = [
    { s: 'tech-demo', c: 'electronics', b: 'soundly', slug: 'wireless-headphones', name: 'سماعات لاسلكية Soundly', img: 'p-headphones', desc: 'سماعات بلوتوث بعزل ضوضاء وبطارية تدوم 30 ساعة.', v: [['Black', 1899, 25], ['White', 1949, 12]] },
    { s: 'tech-demo', c: 'electronics', b: 'soundly', slug: 'smart-watch', name: 'ساعة ذكية Soundly', img: 'p-smartwatch', desc: 'ساعة ذكية لتتبع النشاط والنوم مع شاشة AMOLED.', v: [['44mm', 2450, 15]] },
    { s: 'life-demo', c: 'fashion', b: 'urbanstep', slug: 'white-sneakers', name: 'حذاء رياضي أبيض UrbanStep', img: 'p-sneakers', desc: 'حذاء خفيف ومريح للاستخدام اليومي.', v: [['42', 1250, 10], ['43', 1250, 8], ['44', 1250, 0]] },
    { s: 'life-demo', c: 'fashion', b: null, slug: 'sunglasses', name: 'نظارة شمسية عصرية', img: 'p-sunglasses', desc: 'عدسات بحماية UV400.', v: [['Black', 640, 30]] },
    { s: 'life-demo', c: 'home', b: 'brewmate', slug: 'espresso-machine', name: 'ماكينة إسبريسو BrewMate', img: 'p-coffee', desc: 'ماكينة قهوة بضغط 15 بار.', v: [['Steel', 3200, 6]] },
    { s: 'life-demo', c: 'sports', b: 'flexa', slug: 'yoga-mat', name: 'سجادة يوجا Flexa', img: 'p-yoga', desc: 'سجادة مانعة للانزلاق بسمك 6 مم.', v: [['Teal', 380, 40]] },
    { s: 'tech-demo', c: 'electronics', b: 'voltcore', slug: 'wireless-earbuds', name: 'سماعات أذن لاسلكية VoltCore', img: 'p-earbuds', desc: 'سماعات أذن صغيرة بعلبة شحن وصوت نقي.', v: [['White', 990, 30], ['Black', 990, 22]] },
    { s: 'tech-demo', c: 'electronics', b: 'voltcore', slug: 'bluetooth-speaker', name: 'مكبر صوت محمول VoltCore', img: 'p-speaker', desc: 'مكبر صوت بلوتوث مقاوم للرذاذ، يعمل 20 ساعة.', v: [['Black', 1450, 18]] },
    { s: 'tech-demo', c: 'electronics', b: 'lenscraft', slug: 'dslr-camera', name: 'كاميرا رقمية LensCraft', img: 'p-camera', desc: 'كاميرا DSLR بعدسة 18-55مم للمبتدئين والمحترفين.', v: [['Kit 18-55', 18900, 4]] },
    { s: 'tech-demo', c: 'electronics', b: null, slug: 'ultrabook-laptop', name: 'لابتوب خفيف 14 بوصة', img: 'p-laptop', desc: 'لابتوب خفيف للعمل والدراسة ببطارية تدوم طوال اليوم.', v: [['8GB/256GB', 24500, 7], ['16GB/512GB', 29900, 3]] },
    { s: 'tech-demo', c: 'electronics', b: 'soundly', slug: 'classic-watch', name: 'ساعة يد كلاسيكية', img: 'p-watch', desc: 'ساعة أنيقة بسوار جلد وحركة كوارتز يابانية.', v: [['Brown', 2100, 9]] },
    { s: 'life-demo', c: 'fashion', b: 'urbanstep', slug: 'leather-backpack', name: 'حقيبة ظهر جلدية', img: 'p-backpack', desc: 'حقيبة جلد طبيعي بجيب للابتوب 15 بوصة.', v: [['Brown', 1750, 12]] },
    { s: 'life-demo', c: 'fashion', b: 'denimandco', slug: 'basic-white-tshirt', name: 'تيشيرت أبيض أساسي', img: 'p-tshirt', desc: 'قطن 100% بقصّة مريحة.', v: [['M', 350, 50], ['L', 350, 45], ['XL', 350, 30]] },
    { s: 'rosa-demo', c: 'fashion', b: null, slug: 'summer-dress', name: 'فستان صيفي', img: 'p-dress', desc: 'فستان خفيف بألوان صيفية.', v: [['S', 890, 8], ['M', 890, 10]] },
    { s: 'life-demo', c: 'sports', b: 'urbanstep', slug: 'running-shoes', name: 'حذاء جري UrbanStep', img: 'p-runners', desc: 'حذاء جري بنعل مرن وامتصاص صدمات.', v: [['41', 1650, 14], ['42', 1650, 11], ['43', 1650, 9]] },
    { s: 'life-demo', c: 'home', b: 'brewmate', slug: 'frying-pan', name: 'مقلاة غير لاصقة BrewMate', img: 'p-pan', desc: 'مقلاة 28 سم بطلاء غير لاصق وقاعدة حثّية.', v: [['28cm', 620, 20]] },
    { s: 'life-demo', c: 'home', b: 'casanour', slug: 'ceramic-dinner-set', name: 'طقم أطباق سيراميك', img: 'p-plates', desc: 'طقم 12 قطعة بتصميم هادئ.', v: [['12 pcs', 1150, 15]] },
    { s: 'life-demo', c: 'home', b: 'casanour', slug: 'table-lamp', name: 'مصباح طاولة', img: 'p-lamp', desc: 'إضاءة دافئة بقاعدة خشبية.', v: [['Beige', 540, 25]] },
    { s: 'life-demo', c: 'home', b: 'casanour', slug: 'cotton-bedding', name: 'طقم مفارش قطن', img: 'p-bedding', desc: 'مفارش قطن 400 غرزة لسرير كينج.', v: [['King', 1490, 13]] },
    { s: 'life-demo', c: 'sports', b: 'fitpro', slug: 'dumbbell-pair', name: 'زوج دامبل FitPro', img: 'p-dumbbells', desc: 'دامبل مطاطي 2×10 كجم.', v: [['2x10kg', 1200, 16]] },
    { s: 'life-demo', c: 'sports', b: 'fitpro', slug: 'football', name: 'كرة قدم FitPro', img: 'p-football', desc: 'كرة مقاس 5 للملاعب العشبية.', v: [['Size 5', 450, 35]] },
    { s: 'rosa-demo', c: 'beauty', b: 'glowlab', slug: 'moisturizer-cream', name: 'كريم ترطيب GlowLab', img: 'p-cream', desc: 'كريم ترطيب يومي بالهيالورونيك.', v: [['50ml', 420, 28]] },
    { s: 'rosa-demo', c: 'beauty', b: 'glowlab', slug: 'floral-perfume', name: 'عطر زهري GlowLab', img: 'p-perfume', desc: 'عطر زهري ناعم يدوم طويلاً.', v: [['100ml', 1350, 12]] },
    { s: 'rosa-demo', c: 'beauty', b: null, slug: 'matte-lipstick-set', name: 'طقم أحمر شفاه مات', img: 'p-lipstick', desc: 'ثلاث درجات مات طويلة الثبات.', v: [['Set of 3', 380, 20]] },
  ];
  for (const p of P) {
    if (await prisma.product.findUnique({ where: { slug: p.slug } })) continue;
    await prisma.product.create({ data: {
      sellerId: sellers[p.s], categoryId: cats[p.c], brandId: p.b ? brands[p.b] : null, name: p.name, slug: p.slug, description: p.desc, status: 'APPROVED',
      images: { create: [{ url: `/images/${p.img}.jpg`, alt: p.name, credit: credit(p.img) }] },
      variants: { create: p.v.map(([n, price, stock]: any, i) => ({ sku: `${p.slug}-${i + 1}`.toUpperCase(), name: n, price, inventory: { create: { quantity: stock } } })) },
    } });
  }
  await seedCatalog2();
  await seedCatalog3();
  await seedCatalog4();
  await prisma.$executeRaw`UPDATE products SET description = replace(description, ' (بيانات تجريبية)', '') WHERE description LIKE '%(بيانات تجريبية)%'`;
  await prisma.$executeRaw`UPDATE stores SET description = replace(description, ' (بيانات تجريبية)', '') WHERE description LIKE '%(بيانات تجريبية)%'`;
  await seedHistory();
  // ---- platform content (banners, campaigns, pages, settings) ----
  const settings: Record<string, string> = {
    siteTagline: 'سوق متعدد البائعين، كل ما تحتاجه في مكان واحد',
    announcement: 'توصيل مجاني للطلبات فوق 1500 ج.م',
    supportEmail: 'support@souqvo.example',
    freeShippingThreshold: '1500',
    currency: 'EGP',
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }
  if ((await prisma.banner.count()) === 0) {
    await prisma.banner.createMany({ data: [
      { title: 'توصيل مجاني للطلبات فوق 1500 ج.م', subtitle: 'على كل المحافظات', position: 'HOME_STRIP', sortOrder: 0, linkUrl: '/products' },
      { title: 'عروض الأسبوع على الإلكترونيات', subtitle: 'خصومات حتى 30%', position: 'HOME_STRIP', sortOrder: 1, linkUrl: '/deals' },
    ] });
  }
  await prisma.campaign.upsert({
    where: { slug: 'winter-2026' }, update: {},
    create: { slug: 'winter-2026', title: 'عروض الشتاء', description: 'تخفيضات على الأزياء والمنزل حتى نهاية يناير.', badgeText: 'خصم 20%', linkUrl: '/deals' },
  });
  await prisma.page.upsert({
    where: { slug: 'about' }, update: {},
    create: { slug: 'about', title: 'عن سوقفو', body: 'سوقفو منصة تجارة إلكترونية متعددة البائعين: كل بائع له متجره ولوحة تحكمه، وكل طلب يتحول إلى بنود مستقلة لكل بائع مع عمولة منصة واضحة.\n\nهذه نسخة تجريبية: الدفع تجريبي ولا يتم سحب أي مبلغ، والصور توضيحية.' },
  });

  console.log('demo seed done');
}

/**
 * Synthetic history: orders, shipments, reviews, coupons, payouts, tickets...
 * Runs once: guarded by the SQD- order-number prefix. Every number here is fake.
 */
async function seedHistory() {
  if (await prisma.order.findFirst({ where: { number: { startsWith: 'SQD-' } } })) return;
  const customer = await prisma.user.findUniqueOrThrow({ where: { email: 'customer@souqvo.demo' } });
  // A default address so the demo buyer can go from cart to order without typing one.
  if (!(await prisma.address.findFirst({ where: { userId: customer.id } }))) {
    await prisma.address.create({ data: { userId: customer.id, label: 'المنزل', fullName: 'عميل تجريبي', phone: '01000000000', governorate: 'الجيزة', city: 'الجيزة', street: 'شارع الهرم 12', isDefault: true } });
  }
  const sellerUsers = await prisma.seller.findMany({ include: { store: true } });
  const byStore = Object.fromEntries(sellerUsers.map((s) => [s.store?.slug, s]));
  const prods = await prisma.product.findMany({ include: { variants: { include: { inventory: true } }, images: { take: 1 } } });
  const P = (slug: string) => prods.find((p) => p.slug === slug)!;
  const day = 86400_000; const now = Date.now();
  const mkOrder = async (n: number, lines: [string, number][], opts: { daysAgo: number; coupon?: string; discount?: number; status?: 'PAID' | 'PENDING_PAYMENT' | 'CANCELLED' }) => {
    const items = lines.map(([slug, qty]) => {
      const p = P(slug); const v = p.variants[0]; const rate = Number(sellerUsers.find((x) => x.id === p.sellerId)!.commissionRate);
      const line = Number(v.price) * qty;
      return { variantId: v.id, sellerId: p.sellerId, productId: p.id, name: p.name, sku: v.sku, imageUrl: p.images[0]?.url ?? null, unitPrice: v.price, quantity: qty, commissionRate: rate, commission: Math.round(line * rate) / 100, fulfilment: 'NEW' as const };
    });
    const subtotal = items.reduce((a, i) => a + Number(i.unitPrice) * i.quantity, 0);
    const shipping = subtotal >= 1500 ? 0 : 50;
    const discount = opts.discount ?? 0;
    const o = await prisma.order.create({ data: {
      number: 'SQD-' + String(n).padStart(4, '0'), userId: customer.id, status: opts.status ?? 'PAID',
      subtotal, shipping, discount, couponCode: opts.coupon, total: Math.round((subtotal + shipping - discount) * 100) / 100,
      address: { fullName: 'عميل تجريبي', phone: '01000000000', governorate: 'القاهرة', city: 'مدينة نصر', street: '١ شارع التجربة' },
      expiresAt: new Date(now - opts.daysAgo * day + 15 * 60000), paidAt: opts.status === 'PAID' ? new Date(now - opts.daysAgo * day + 60000) : null,
      createdAt: new Date(now - opts.daysAgo * day), items: { create: items },
      payments: opts.status === 'PAID' ? { create: { status: 'SUCCEEDED', amount: Math.round((subtotal + shipping - discount) * 100) / 100, reference: 'demo-' + n, idempotencyKey: 'demo-' + n } } : undefined,
    }, include: { items: true } });
    return o;
  };
  // Spread over the last 3 months so payout periods have data.
  const o1 = await mkOrder(1, [['wireless-headphones', 1], ['yoga-mat', 2]], { daysAgo: 70 });
  const o2 = await mkOrder(2, [['espresso-machine', 1]], { daysAgo: 62, coupon: 'WELCOME10', discount: 320 });
  const o3 = await mkOrder(3, [['white-sneakers', 1], ['basic-white-tshirt', 2]], { daysAgo: 40 });
  const o4 = await mkOrder(4, [['moisturizer-cream', 2], ['matte-lipstick-set', 1]], { daysAgo: 33 });
  const o5 = await mkOrder(5, [['dumbbell-pair', 1], ['football', 1]], { daysAgo: 12 });
  const o6 = await mkOrder(6, [['wireless-earbuds', 1], ['bluetooth-speaker', 1]], { daysAgo: 5 });
  await mkOrder(7, [['summer-dress', 1]], { daysAgo: 2, status: 'CANCELLED' });
  await mkOrder(8, [['table-lamp', 1]], { daysAgo: 0, status: 'PENDING_PAYMENT' });

  // Shipments at every stage of the flow.
  const mkShip = async (o: { id: string; number: string }, status: string, events: string[], daysAgo: number, delivered = false) => {
    await prisma.shipment.create({ data: { orderId: o.id, carrier: 'أرامكس (تجريبي)', trackingNumber: 'DEMO-' + o.number, status,
      events: { create: events.map((st, i) => ({ status: st, note: null, at: new Date(now - (daysAgo - i) * day) })) } } });
    if (delivered) await prisma.orderItem.updateMany({ where: { orderId: o.id }, data: { fulfilment: 'DELIVERED' } });
    else if (['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(status)) await prisma.orderItem.updateMany({ where: { orderId: o.id }, data: { fulfilment: 'SHIPPED' } });
  };
  await mkShip(o1, 'DELIVERED', ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'], 69, true);
  await mkShip(o2, 'DELIVERED', ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'], 61, true);
  await mkShip(o3, 'DELIVERED', ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'], 39, true);
  await mkShip(o4, 'IN_TRANSIT', ['PREPARING', 'PICKED_UP', 'IN_TRANSIT'], 32);
  await mkShip(o5, 'OUT_FOR_DELIVERY', ['PREPARING', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'], 11);
  await mkShip(o6, 'PREPARING', ['PREPARING'], 4);

  // Coupons.
  const c1 = await prisma.coupon.create({ data: { code: 'WELCOME10', kind: 'PERCENT', value: 10, usedCount: 1 } });
  await prisma.coupon.create({ data: { code: 'SAVE100', kind: 'FIXED', value: 100, minSubtotal: 2000, maxUses: 50 } });
  await prisma.coupon.create({ data: { code: 'EXPIRED5', kind: 'PERCENT', value: 5, endsAt: new Date(now - 30 * day) } });
  await prisma.couponRedemption.create({ data: { couponId: c1.id, userId: customer.id, orderId: o2.id } });

  // Reviews: approved ones shape the rating, one waits for moderation.
  const rv = async (slug: string, rating: number, title: string, body: string, status = 'APPROVED') => {
    const p = P(slug);
    await prisma.review.create({ data: { productId: p.id, userId: customer.id, rating, title, body, status, createdAt: new Date(now - Math.random() * 60 * day) } });
  };
  await rv('wireless-headphones', 5, 'صوت ممتاز', 'العزل ممتاز والبطارية تدوم فعلاً.');
  await rv('smart-watch', 4, 'شاشة جميلة', 'مريحة في اللبس، ليت التطبيق أسرع قليلاً.');
  await rv('white-sneakers', 5, 'مريح جداً', 'خامة ممتازة للمشي اليومي.');
  await rv('espresso-machine', 4, 'قهوة رائعة', 'تستاهل سعرها، الضغط قوي.');
  await rv('yoga-mat', 5, null as any, 'سماكة مظبوطة ومضادة للانزلاق.');
  await rv('moisturizer-cream', 4, 'ترطيب هادي', 'مناسب للبشرة الحساسة.');
  await rv('floral-perfume', 5, 'ثبات ممتاز', 'ريحته هادية وتفضل طوال اليوم.');
  await rv('running-shoes', 3, 'كويس بس مقاسه ضيق', 'اطلب مقاس أكبر بنمرة.');
  await rv('leather-backpack', 5, null as any, 'جلد طبيعي وشكل شيك.', 'PENDING');

  // A return on a delivered order, already answered.
  await prisma.returnRequest.create({ data: { orderId: o3.id, userId: customer.id, reason: 'المقاس غير مناسب', status: 'APPROVED', adminNote: 'سيتم الاستلام خلال 48 ساعة (تجريبي).', createdAt: new Date(now - 10 * day) } });

  // Payouts for the two older months.
  const period = (d: number) => new Date(now - d * day).toISOString().slice(0, 7);
  for (const [slug, d, st] of [['tech-demo', 70, 'PAID'], ['life-demo', 70, 'PAID'], ['rosa-demo', 40, 'PENDING'], ['tech-demo', 40, 'PENDING'], ['life-demo', 40, 'PENDING']] as const) {
    const s2 = byStore[slug];
    const items = await prisma.orderItem.findMany({ where: { sellerId: s2.id, fulfilment: 'DELIVERED', order: { status: 'PAID' } }, include: { order: true } });
    const net = items.filter((i) => i.order.createdAt.toISOString().slice(0, 7) === period(d)).reduce((a, i) => a + Number(i.unitPrice) * i.quantity - Number(i.commission), 0);
    if (net > 0) await prisma.payout.create({ data: { sellerId: s2.id, period: period(d), amount: Math.round(net * 100) / 100, status: st, reference: st === 'PAID' ? 'DEMO-BANK-1' : null, paidAt: st === 'PAID' ? new Date(now - d * day + 2 * day) : null } });
  }

  // Notifications for the customer and a seller.
  const note = (userId: string, title: string, body: string, link: string | null, d: number, read: boolean) =>
    prisma.notification.create({ data: { userId, title, body, link, createdAt: new Date(now - d * day), readAt: read ? new Date(now - d * day + 3600_000) : null } });
  await note(customer.id, 'تم استلام طلبك', 'طلبك SQD-0006 مدفوع وسيتم تجهيزه للشحن.', null, 5, true);
  await note(customer.id, 'شحنتك خرجت للتوصيل', 'طلب SQD-0005 سيصلك اليوم.', null, 1, false);
  await note(customer.id, 'تمت الموافقة على طلب الإرجاع', 'سيتم الاستلام خلال 48 ساعة.', null, 10, false);
  const tech = byStore['tech-demo'];
  await note(tech.userId, 'تم تحويل مستحقاتك', 'دفعة الشهر الماضي تم تحويلها (تجريبي).', null, 20, false);

  // Support tickets.
  const t1 = await prisma.supportTicket.create({ data: { userId: customer.id, subject: 'أريد تغيير عنوان التوصيل', status: 'ANSWERED', createdAt: new Date(now - 6 * day) } });
  await prisma.ticketMessage.createMany({ data: [
    { ticketId: t1.id, authorId: customer.id, body: 'أهلاً، هل يمكن تغيير عنوان طلب SQD-0006؟' },
    { ticketId: t1.id, authorId: tech.userId, isStaff: true, body: 'أهلاً بك، تم تحديث العنوان بنجاح (تجريبي).' },
  ] });
  const t2 = await prisma.supportTicket.create({ data: { userId: customer.id, subject: 'استفسار عن الضمان', priority: 'HIGH', createdAt: new Date(now - 1 * day) } });
  await prisma.ticketMessage.create({ data: { ticketId: t2.id, authorId: customer.id, body: 'هل الساعة الذكية عليها ضمان؟' } });

  // Audit trail sample.
  await prisma.auditLog.createMany({ data: [
    { action: 'auth.login', userId: customer.id, metadata: { demo: true } },
    { action: 'order.checkout', userId: customer.id, entity: 'Order', entityId: o6.id, metadata: { demo: true } },
    { action: 'seller.payout.paid', entity: 'Payout', metadata: { demo: true } },
  ] });
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
