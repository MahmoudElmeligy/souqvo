/** Generated: catalog growth phase 2 (~150 products). Synthetic demo data; photos Unsplash, credits in docs/IMAGE-CREDITS.md. */
import { PrismaClient } from '@prisma/client';
import credits from './credits.json';
const cr = credits as Record<string, { photographer: string; url: string }>;
const credit = (k: string) => { const c = cr[k]; const src = c.url.includes('pexels.com') ? 'Pexels' : 'Unsplash'; return `${c.photographer} / ${src} (${c.url})`; };
const prisma = new PrismaClient();
export async function seedCatalog3() {
  if ((await prisma.product.count()) >= 140) return;
  const sellers = Object.fromEntries((await prisma.seller.findMany({ include: { store: true } })).map((s) => [s.store?.slug, s.id]));
  const cats: Record<string, string> = {};
  for (const c of await prisma.category.findMany()) cats[c.slug] = c.id;
  const brands: Record<string, string> = {};
  for (const b of await prisma.brand.findMany()) brands[b.slug] = b.id;
  const P: any[] = [
    { s: "life-demo", c: "office", b: "officeline", slug: "desk-lamp", name: "مصباح مكتب LED", img: "desk-lamp", desc: "مصباح مكتب بإضاءة قابلة للتعديل وذراع مرن. (بيانات تجريبية)", v: [["White",650,25,null],["Black",650,20,845]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "stapler", name: "دباسة معدنية قوية", img: "stapler", desc: "دباسة معدنية تدبس حتى 30 ورقة. (بيانات تجريبية)", v: [["Gray",140,80,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "file-folders", name: "طقم ملفات أرشيف 10 قطع", img: "file-folders", desc: "ملفات أرشيف ملونة لتنظيم الأوراق. (بيانات تجريبية)", v: [["Colors",220,50,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "desk-clock", name: "ساعة مكتب خشبية", img: "desk-clock", desc: "ساعة مكتب خشبية بتصميم هادئ. (بيانات تجريبية)", v: [["Wood",380,15,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "pen-holder", name: "حامل أقلام شبكي", img: "pen-holder", desc: "حامل أقلام معدني شبكي للمكتب. (بيانات تجريبية)", v: [["Black",95,100,123]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "paper-stack", name: "ورق طباعة A4 (5 رزم)", img: "paper-stack", desc: "ورق طباعة أبيض 80 جرام، 5 رزم. (بيانات تجريبية)", v: [["80gsm",340,60,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "calculator", name: "آلة حاسبة مكتبية 12 رقم", img: "calculator", desc: "آلة حاسبة مكتبية بشاشة كبيرة. (بيانات تجريبية)", v: [["Black",260,35,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "dog-toy", name: "لعبة شد للكلاب", img: "dog-toy", desc: "لعبة حبل متينة للعب مع الكلاب. (بيانات تجريبية)", v: [["Rope",130,70,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "cat-tree", name: "برج خدش للقطط 3 طوابق", img: "cat-tree", desc: "برج خدش ولعب للقطط بثلاثة مستويات. (بيانات تجريبية)", v: [["Beige",1450,8,1885]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "pet-carrier", name: "شنطة سفر للحيوانات الأليفة", img: "pet-carrier", desc: "شنطة حمل مريحة للحيوانات الصغيرة. (بيانات تجريبية)", v: [["Gray",720,18,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "bird-cage", name: "قفص طيور معدني", img: "bird-cage", desc: "قفص معدني واسع للطيور الصغيرة. (بيانات تجريبية)", v: [["White",540,12,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "hamster-cage", name: "قفص هامستر بطابقين", img: "hamster-cage", desc: "قفص هامستر بطابقين وعجلة لعب. (بيانات تجريبية)", v: [["Blue",460,10,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "dog-sweater", name: "سويتر شتوي للكلاب", img: "dog-sweater", desc: "سويتر صوف دافئ للكلاب الصغيرة. (بيانات تجريبية)", v: [["M",240,25,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "pet-shampoo", name: "شامبو لطيف للحيوانات", img: "pet-shampoo", desc: "شامبو لطيف برائحة منعشة للحيوانات الأليفة. (بيانات تجريبية)", v: [["250ml",165,40,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "vr-headset", name: "نظارة واقع افتراضي VR", img: "vr-headset", desc: "نظارة واقع افتراضي بدقة عالية وتتبع دقيق. (بيانات تجريبية)", v: [["128GB",9500,6,12350]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "gaming-monitor", name: "شاشة قيمنج منحنية 32 بوصة", img: "gaming-monitor", desc: "شاشة منحنية 165 هرتز لتجربة لعب سلسة. (بيانات تجريبية)", v: [["165Hz",8900,7,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "racing-wheel", name: "عجلة قيادة للألعاب", img: "racing-wheel", desc: "عجلة قيادة مع بدالات لألعاب السباقات. (بيانات تجريبية)", v: [["Black",3400,5,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "arcade-stick", name: "عصا أركيد قتال", img: "arcade-stick", desc: "عصا أركيد بأزرار حساسة لألعاب القتال. (بيانات تجريبية)", v: [["Black",1250,9,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "gaming-desk", name: "مكتب قيمنج بإضاءة", img: "gaming-desk", desc: "مكتب قيمنج بسطح واسع وإضاءة RGB. (بيانات تجريبية)", v: [["120cm",4200,4,5460]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "led-strip", name: "شريط إضاءة RGB ذكي 5 متر", img: "led-strip", desc: "شريط إضاءة ذكي يتزامن مع الموسيقى. (بيانات تجريبية)", v: [["5m",480,30,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "controller-stand", name: "حامل أيدي تحكم مزدوج", img: "controller-stand", desc: "حامل شحن ليدين تحكم في نفس الوقت. (بيانات تجريبية)", v: [["Black",220,40,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "toy-train", name: "قطار خشبي بالسكة", img: "toy-train", desc: "قطار خشبي مع سكة ومحطة، 30 قطعة. (بيانات تجريبية)", v: [["30pcs",620,14,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "dollhouse", name: "بيت دمى خشبي", img: "dollhouse", desc: "بيت دمى خشبي بغرف مفروشة. (بيانات تجريبية)", v: [["Pink",1750,6,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "toy-kitchen", name: "مطبخ أطفال بالأدوات", img: "toy-kitchen", desc: "مطبخ لعب كامل مع أدوات الطبخ. (بيانات تجريبية)", v: [["White",1350,7,1755]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "kids-tent", name: "خيمة لعب أطفال", img: "kids-tent", desc: "خيمة لعب ملونة سهلة التركيب. (بيانات تجريبية)", v: [["Stars",540,16,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "skateboard", name: "سكيت بورد للمبتدئين", img: "skateboard", desc: "سكيت بورد خشبي مناسب للمبتدئين. (بيانات تجريبية)", v: [["Blue",890,11,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "coloring-books", name: "طقم تلوين للأطفال", img: "coloring-books", desc: "4 كتب تلوين مع أقلام ملونة. (بيانات تجريبية)", v: [["4books",145,55,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "lipstick-set", name: "طقم أحمر شفاه 6 درجات", img: "lipstick-set", desc: "طقم أحمر شفاه مطفي بست درجات. (بيانات تجريبية)", v: [["Set",690,20,897]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "hair-straightener", name: "مكواة شعر سيراميك", img: "hair-straightener", desc: "مكواة شعر سيراميك بحرارة قابلة للتعديل. (بيانات تجريبية)", v: [["Black",1150,12,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "face-roller", name: "رولر تدليك الوجه بالكوارتز", img: "face-roller", desc: "رولر كوارتز وردي لتدليك البشرة. (بيانات تجريبية)", v: [["Rose",210,30,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "makeup-mirror", name: "مراية مكياج بإضاءة LED", img: "makeup-mirror", desc: "مراية مكياج مضيئة بقاعدة ثابتة. (بيانات تجريبية)", v: [["White",560,15,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "bath-set", name: "طقم استحمام باللافندر", img: "bath-set", desc: "طقم استحمام هدايا برائحة اللافندر. (بيانات تجريبية)", v: [["Set",430,22,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "basketball", name: "كرة سلة مقاس 7", img: "basketball", desc: "كرة سلة رسمية بخامة مضادة للانزلاق. (بيانات تجريبية)", v: [["Orange",520,25,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "boxing-gloves", name: "قفازات ملاكمة جلد", img: "boxing-gloves", desc: "قفازات ملاكمة جلد بحشوة مريحة. (بيانات تجريبية)", v: [["12oz",980,12,1274]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "camping-tent", name: "خيمة تخييم لـ 4 أفراد", img: "camping-tent", desc: "خيمة مقاومة للمطر تسع 4 أفراد. (بيانات تجريبية)", v: [["Green",2600,6,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "tennis-balls", name: "كرات تنس (علبة 3)", img: "tennis-balls", desc: "علبة 3 كرات تنس معتمدة. (بيانات تجريبية)", v: [["Yellow",180,60,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "yoga-blocks", name: "طوب يوجا (قطعتين)", img: "yoga-blocks", desc: "طوب يوجا فلين طبيعي، قطعتين. (بيانات تجريبية)", v: [["Cork",340,28,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "kettlebell", name: "كتل بيل حديد 16 كجم", img: "kettlebell", desc: "كتل بيل حديد بمقبض مريح 16 كجم. (بيانات تجريبية)", v: [["16kg",1150,10,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "wall-art-frames", name: "طقم لوحات حائط 3 قطع", img: "wall-art-frames", desc: "3 لوحات فنية بإطارات خشبية. (بيانات تجريبية)", v: [["Abstract",890,10,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "candle-set", name: "طقم شموع معطرة 4 قطع", img: "candle-set", desc: "4 شموع معطرة في برطمانات زجاجية. (بيانات تجريبية)", v: [["Vanilla",380,30,494]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "throw-blanket", name: "بطانية قطن منسوجة", img: "throw-blanket", desc: "بطانية قطن ناعمة بلون هادئ. (بيانات تجريبية)", v: [["Beige",640,18,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "ceramic-vase", name: "مزهرية سيراميك يدوية", img: "ceramic-vase", desc: "مزهرية سيراميك مصنوعة يدوياً. (بيانات تجريبية)", v: [["White",460,14,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "knife-set", name: "طقم سكاكين مطبخ 6 قطع", img: "knife-set", desc: "6 سكاكين ستانلس مع قاعدة خشبية. (بيانات تجريبية)", v: [["Steel",1250,9,null]] },
    { s: "life-demo", c: "fashion", b: "denimandco", slug: "denim-jacket", name: "جاكيت جينز كلاسيك", img: "denim-jacket", desc: "جاكيت جينز كلاسيك بقصة مريحة. (بيانات تجريبية)", v: [["M",1450,10,null],["L",1450,8,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "earrings", name: "أقراط فضة مطلية", img: "earrings", desc: "أقراط مطلية بالفضة بتصميم بسيط. (بيانات تجريبية)", v: [["Silver",340,25,null]] },
    { s: "life-demo", c: "fashion", b: "denimandco", slug: "beanie", name: "قبعة صوف شتوية", img: "beanie", desc: "قبعة صوف دافئة بلون موحد. (بيانات تجريبية)", v: [["Gray",165,45,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "sandals", name: "صندل صيفي مريح", img: "sandals", desc: "صندل صيفي بنعل طبي مريح. (بيانات تجريبية)", v: [["39",480,20,624],["41",480,18,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "crossbody-bag", name: "شنطة كروس صغيرة", img: "crossbody-bag", desc: "شنطة كروس عملية بحزام قابل للتعديل. (بيانات تجريبية)", v: [["Black",620,16,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "smartphone", name: "موبايل Nova X5", img: "smartphone", desc: "موبايل بكاميرا 108 ميجابكسل وبطارية تدوم يومين. (بيانات تجريبية)", v: [["128GB",8400,9,10920]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "laptop-stand", name: "ستاند لابتوب ألومنيوم", img: "laptop-stand", desc: "ستاند ألومنيوم قابل للطي بارتفاع مريح. (بيانات تجريبية)", v: [["Silver",540,22,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "charging-dock", name: "قاعدة شحن لاسلكي 3 في 1", img: "charging-dock", desc: "قاعدة تشحن الموبايل والساعة والسماعة معاً. (بيانات تجريبية)", v: [["Black",890,15,null]] },
    { s: "tech-demo", c: "electronics", b: "soundly", slug: "smart-speaker", name: "سماعة ذكية بالمساعد الصوتي", img: "smart-speaker", desc: "سماعة ذكية بصوت محيطي ومساعد صوتي. (بيانات تجريبية)", v: [["Gray",1900,11,null]] },
  ];
  for (const p of P) {
    if (await prisma.product.findUnique({ where: { slug: p.slug } })) continue;
    await prisma.product.create({ data: {
      sellerId: sellers[p.s], categoryId: cats[p.c], brandId: p.b ? brands[p.b] : null, name: p.name, slug: p.slug, description: p.desc, status: 'APPROVED',
      images: { create: [{ url: `/images/${p.img}.jpg`, alt: p.name, credit: credit(p.img) }] },
      variants: { create: p.v.map(([n, price, stock, cap]: any, i: number) => ({ sku: `${p.slug}-${i + 1}`.toUpperCase(), name: n, price, compareAtPrice: cap ?? null, inventory: { create: { quantity: stock } } })) },
    } });
  }
  console.log('catalog3 seeded:', await prisma.product.count());
}
