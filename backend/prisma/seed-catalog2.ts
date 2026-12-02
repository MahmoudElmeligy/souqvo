/** Generated: catalog expansion (Amazon/Noon-style breadth). Synthetic demo data; photos Unsplash, credits in docs/IMAGE-CREDITS.md. */
import { PrismaClient } from '@prisma/client';
import credits from './credits.json';
const cr = credits as Record<string, { photographer: string; url: string }>;
const credit = (k: string) => { const c = cr[k]; const src = c.url.includes('pexels.com') ? 'Pexels' : 'Unsplash'; return `${c.photographer} / ${src} (${c.url})`; };
const prisma = new PrismaClient();
export async function seedCatalog2() {
  if ((await prisma.product.count()) >= 90) return;
  const sellers = Object.fromEntries((await prisma.seller.findMany({ include: { store: true } })).map((s) => [s.store?.slug, s.id]));
  const cats: Record<string, string> = {};
  cats["kids"] = (await prisma.category.upsert({ where: { slug: "kids" }, update: {}, create: { slug: "kids", name: "Kids & Toys", nameAr: "أطفال وألعاب", imageUrl: "/images/teddy-bear.jpg", imageCredit: credit("teddy-bear") } })).id;
  cats["gaming"] = (await prisma.category.upsert({ where: { slug: "gaming" }, update: {}, create: { slug: "gaming", name: "Gaming", nameAr: "قيمنج", imageUrl: "/images/game-controller.jpg", imageCredit: credit("game-controller") } })).id;
  cats["pets"] = (await prisma.category.upsert({ where: { slug: "pets" }, update: {}, create: { slug: "pets", name: "Pet Supplies", nameAr: "مستلزمات الحيوانات", imageUrl: "/images/pet-bed.jpg", imageCredit: credit("pet-bed") } })).id;
  cats["office"] = (await prisma.category.upsert({ where: { slug: "office" }, update: {}, create: { slug: "office", name: "Office & Stationery", nameAr: "مكتب وقرطاسية", imageUrl: "/images/desk-organizer.jpg", imageCredit: credit("desk-organizer") } })).id;
  for (const c of await prisma.category.findMany()) cats[c.slug] = c.id;
  const brands: Record<string, string> = {};
  brands["kiddo"] = (await prisma.brand.upsert({ where: { slug: "kiddo" }, update: {}, create: { slug: "kiddo", name: "Kiddo" } })).id;
  brands["playzone"] = (await prisma.brand.upsert({ where: { slug: "playzone" }, update: {}, create: { slug: "playzone", name: "PlayZone" } })).id;
  brands["petjoy"] = (await prisma.brand.upsert({ where: { slug: "petjoy" }, update: {}, create: { slug: "petjoy", name: "PetJoy" } })).id;
  brands["officeline"] = (await prisma.brand.upsert({ where: { slug: "officeline" }, update: {}, create: { slug: "officeline", name: "OfficeLine" } })).id;
  for (const b of await prisma.brand.findMany()) brands[b.slug] = b.id;
  const P: any[] = [
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "computer-mouse", name: "ماوس لاسلكي Techa", img: "computer-mouse", desc: "ماوس لاسلكي دقيق ببطارية تدوم شهوراً. (بيانات تجريبية)", v: [["Black",450,40,585]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "mechanical-keyboard", name: "كيبورد ميكانيكي Techa", img: "mechanical-keyboard", desc: "كيبورد ميكانيكي بمفاتيح حمراء وإضاءة RGB. (بيانات تجريبية)", v: [["RGB",1650,15,2145]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "computer-monitor", name: "شاشة 27 بوصة Techa", img: "computer-monitor", desc: "شاشة ألعاب 27 بوصة بمعدل 144 هرتز. (بيانات تجريبية)", v: [["27\" 144Hz",7200,8,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "power-bank", name: "باور بانك 20000 مللي أمبير", img: "power-bank", desc: "باور بانك بسعة كبيرة وشحن سريع 22.5 واط. (بيانات تجريبية)", v: [["Black",850,35,1105]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "usb-cable", name: "كابل شحن USB-C مضفر", img: "usb-cable", desc: "كابل مضفر قوي بشحن سريع. (بيانات تجريبية)", v: [["1m",180,100,null],["2m",240,60,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "tablet-computer", name: "تابلت 10 بوصة", img: "tablet-computer", desc: "تابلت خفيف للمذاكرة والترفيه. (بيانات تجريبية)", v: [["64GB",5900,10,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "webcam", name: "كاميرا ويب Full HD", img: "webcam", desc: "كاميرا ويب بدقة 1080p للاجتماعات. (بيانات تجريبية)", v: [["1080p",1100,20,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "microphone-pc", name: "مايكروفون USB للبودكاست", img: "microphone-pc", desc: "مايكروفون مكثف بصوت واضح للتسجيل. (بيانات تجريبية)", v: [["Black",1900,12,null]] },
    { s: "tech-demo", c: "electronics", b: "voltcore", slug: "wifi-router", name: "راوتر Wi-Fi 6", img: "wifi-router", desc: "راوتر سريع يغطي الشقة كلها. (بيانات تجريبية)", v: [["AX3000",2400,14,null]] },
    { s: "tech-demo", c: "electronics", b: "lenscraft", slug: "drone", name: "درون تصوير 4K", img: "drone", desc: "درون بكاميرا 4K وتثبيت إلكتروني. (بيانات تجريبية)", v: [["4K",12500,5,null]] },
    { s: "life-demo", c: "fashion", b: "denimandco", slug: "jeans", name: "جينز أزرق مستقيم", img: "jeans", desc: "جينز قطن بقصة مستقيمة مريحة. (بيانات تجريبية)", v: [["32",950,18,null],["34",950,20,null],["36",950,15,null]] },
    { s: "life-demo", c: "fashion", b: "denimandco", slug: "hoodie", name: "هودي أوفرسايز", img: "hoodie", desc: "هودي قطن ثقيل بقصة واسعة. (بيانات تجريبية)", v: [["M",780,25,1014],["L",780,22,null],["XL",780,18,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "leather-jacket", name: "جاكيت جلد أسود", img: "leather-jacket", desc: "جاكيت جلد طبيعي بتصميم كلاسيك. (بيانات تجريبية)", v: [["M",2900,6,null],["L",2900,5,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "handbag", name: "حقيبة يد جلد", img: "handbag", desc: "حقيبة يد أنيقة بجلد ناعم. (بيانات تجريبية)", v: [["Tan",1350,14,1755],["Black",1350,10,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "wallet", name: "محفظة جلد رجالي", img: "wallet", desc: "محفظة جلد طبيعي بحماية RFID. (بيانات تجريبية)", v: [["Brown",420,40,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "belt", name: "حزام جلد كلاسيك", img: "belt", desc: "حزام جلد بإبزيم معدني. (بيانات تجريبية)", v: [["110cm",310,45,null]] },
    { s: "life-demo", c: "fashion", b: "denimandco", slug: "scarf", name: "وشاح شتوي صوف", img: "scarf", desc: "وشاح صوف دافئ بلمسة ناعمة. (بيانات تجريبية)", v: [["Gray",260,30,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "baseball-cap", name: "كاب قطن", img: "baseball-cap", desc: "كاب قطن بحلقة تعديل خلفية. (بيانات تجريبية)", v: [["Black",190,50,null],["Navy",190,40,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "socks", name: "طقم 5 جوارب رياضية", img: "socks", desc: "جوارب قطن مبطنة للاستخدام اليومي. (بيانات تجريبية)", v: [["39-42",150,60,null]] },
    { s: "life-demo", c: "fashion", b: null, slug: "high-heels", name: "حذاء كعب عالٍ", img: "high-heels", desc: "كعب عالٍ مريح للمناسبات. (بيانات تجريبية)", v: [["38",1150,9,null],["39",1150,8,null]] },
    { s: "life-demo", c: "fashion", b: "urbanstep", slug: "boots", name: "بوت جلد شتوي", img: "boots", desc: "بوت جلد بنعل مقاوم للماء. (بيانات تجريبية)", v: [["41",1750,10,null],["42",1750,9,null],["43",1750,7,null]] },
    { s: "life-demo", c: "fashion", b: "denimandco", slug: "polo-shirt", name: "تيشيرت بولو", img: "polo-shirt", desc: "بولو بيكيه بياقة كلاسيكية. (بيانات تجريبية)", v: [["M",450,30,null],["L",450,28,null]] },
    { s: "life-demo", c: "home", b: "brewmate", slug: "kettle", name: "غلاية كهربائية BrewMate", img: "kettle", desc: "غلاية ستانلس بفصل تلقائي. (بيانات تجريبية)", v: [["1.7L",690,25,897]] },
    { s: "life-demo", c: "home", b: "brewmate", slug: "toaster", name: "محمصة خبز BrewMate", img: "toaster", desc: "محمصة بتحكم في درجة التحمير. (بيانات تجريبية)", v: [["2 Slice",540,20,null]] },
    { s: "life-demo", c: "home", b: "brewmate", slug: "blender", name: "خلاط BrewMate بقوة 800 واط", img: "blender", desc: "خلاط قوي للعصائر والسموذي. (بيانات تجريبية)", v: [["1.5L",980,16,null]] },
    { s: "life-demo", c: "home", b: "brewmate", slug: "microwave", name: "ميكروويف 25 لتر", img: "microwave", desc: "ميكروويف ديجيتال بقائمة طهي سريعة. (بيانات تجريبية)", v: [["25L",3400,7,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "cutting-board", name: "لوح تقطيع خشب بامبو", img: "cutting-board", desc: "لوح تقطيع بامبو طبيعي مضاد للبكتيريا. (بيانات تجريبية)", v: [["M",230,40,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "coffee-mugs", name: "طقم 6 أكواب قهوة", img: "coffee-mugs", desc: "أكواب سيراميك بتصميم بسيط. (بيانات تجريبية)", v: [["6 pcs",380,22,494]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "storage-box", name: "طقم علب تخزين", img: "storage-box", desc: "علب تخزين محكمة للمطبخ. (بيانات تجريبية)", v: [["3 pcs",320,35,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "vacuum-cleaner", name: "مكنسة كهربائية 2000 واط", img: "vacuum-cleaner", desc: "مكنسة قوية بفلتر HEPA. (بيانات تجريبية)", v: [["Red",2600,9,null]] },
    { s: "life-demo", c: "home", b: "brewmate", slug: "air-fryer", name: "قلاية هوائية BrewMate", img: "air-fryer", desc: "قلاية هوائية بدون زيت تقريباً. (بيانات تجريبية)", v: [["5L",3100,11,4030]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "pillow", name: "وسادة ميموري فوم", img: "pillow", desc: "وسادة ميموري فوم تدعم الرقبة. (بيانات تجريبية)", v: [["50x70",460,26,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "curtain", name: "ستارة عازلة للضوء", img: "curtain", desc: "ستارة بلاك آوت بلون هادئ. (بيانات تجريبية)", v: [["140x260",620,15,null]] },
    { s: "life-demo", c: "home", b: "casanour", slug: "wall-clock", name: "ساعة حائط خشبية", img: "wall-clock", desc: "ساعة حائط بتصميم اسكندنافي. (بيانات تجريبية)", v: [["30cm",350,24,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "bicycle", name: "دراجة هوائية 26 بوصة", img: "bicycle", desc: "دراجة بـ 21 سرعة للمدينة. (بيانات تجريبية)", v: [["Black",5400,4,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "bike-helmet", name: "خوذة دراجة FitPro", img: "bike-helmet", desc: "خوذة خفيفة بتهوية ممتازة. (بيانات تجريبية)", v: [["M",520,18,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "tennis-racket", name: "مضرب تنس FitPro", img: "tennis-racket", desc: "مضرب تنس كربون للمبتدئين والمحترفين. (بيانات تجريبية)", v: [["L2",1450,10,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "gym-bag", name: "شنطة جيم FitPro", img: "gym-bag", desc: "شنطة رياضية بجيب للحذاء. (بيانات تجريبية)", v: [["Black",490,28,637]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "water-bottle", name: "زجاجة مياه رياضية", img: "water-bottle", desc: "زجاجة خالية من BPA بغطاء محكم. (بيانات تجريبية)", v: [["750ml",170,70,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "resistance-bands", name: "طقم أحبال مقاومة", img: "resistance-bands", desc: "5 مستويات مقاومة للتمارين المنزلية. (بيانات تجريبية)", v: [["Set of 5",290,32,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "jump-rope", name: "حبل قفز قابل للتعديل", img: "jump-rope", desc: "حبل قفز بمحامل كروية ناعمة. (بيانات تجريبية)", v: [["Black",120,55,null]] },
    { s: "life-demo", c: "sports", b: "fitpro", slug: "swim-goggles", name: "نظارة سباحة", img: "swim-goggles", desc: "نظارة سباحة مضادة للضباب. (بيانات تجريبية)", v: [["Adult",210,38,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "shampoo", name: "شامبو طبيعي GlowLab", img: "shampoo", desc: "شامبو خالٍ من السلفات للشعر الجاف. (بيانات تجريبية)", v: [["400ml",240,45,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "hair-dryer", name: "مجفف شعر أيوني", img: "hair-dryer", desc: "مجفف شعر أيوني يقلل التقصف. (بيانات تجريبية)", v: [["2200W",1250,13,1625]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "makeup-palette", name: "باليت ظلال عيون", img: "makeup-palette", desc: "12 درجة نيود مطفية ولامعة. (بيانات تجريبية)", v: [["Nude",520,20,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "face-mask", name: "ماسك طين للوجه", img: "face-mask", desc: "ماسك طين طبيعي لتنقية البشرة. (بيانات تجريبية)", v: [["100ml",160,50,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "nail-polish", name: "طقم طلاء أظافر", img: "nail-polish", desc: "6 درجات ثابتة بلمعة طويلة. (بيانات تجريبية)", v: [["6 colors",210,34,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "makeup-brushes", name: "طقم فرش مكياج", img: "makeup-brushes", desc: "12 فرشاة ناعمة بشعيرات صناعية. (بيانات تجريبية)", v: [["12 pcs",340,25,null]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "serum-bottle", name: "سيروم فيتامين C", img: "serum-bottle", desc: "سيروم مضيء للبشرة بفيتامين C. (بيانات تجريبية)", v: [["30ml",480,27,624]] },
    { s: "rosa-demo", c: "beauty", b: "glowlab", slug: "soap", name: "طقم صابون طبيعي", img: "soap", desc: "صابون مصنوع يدوياً بزيوت طبيعية. (بيانات تجريبية)", v: [["4 pcs",130,60,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "teddy-bear", name: "دب قطيفة كبير", img: "teddy-bear", desc: "دب قطيفة ناعم وآمن للأطفال. (بيانات تجريبية)", v: [["60cm",390,16,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "building-blocks", name: "مكعبات بناء 250 قطعة", img: "building-blocks", desc: "مكعبات بناء ملونة لتنمية الخيال. (بيانات تجريبية)", v: [["250 pcs",650,14,845]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "kids-backpack", name: "حقيبة مدرسة أطفال", img: "kids-backpack", desc: "حقيبة مدرسية خفيفة بظهر مبطن. (بيانات تجريبية)", v: [["Blue",480,20,null],["Pink",480,18,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "jigsaw-puzzle", name: "بازل 1000 قطعة", img: "jigsaw-puzzle", desc: "بازل لجميع الأعمار بطباعة عالية الجودة. (بيانات تجريبية)", v: [["1000 pcs",280,25,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "toy-car", name: "سيارة لعبة بريموت", img: "toy-car", desc: "سيارة تحكم عن بعد سريعة. (بيانات تجريبية)", v: [["Red",720,12,936]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "doll", name: "دمية بيت", img: "doll", desc: "دمية بملابس قابلة للتغيير. (بيانات تجريبية)", v: [["Classic",350,22,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "crayons", name: "طقم ألوان شمع 24", img: "crayons", desc: "ألوان شمع آمنة غير سامة. (بيانات تجريبية)", v: [["24",90,80,null]] },
    { s: "life-demo", c: "kids", b: "kiddo", slug: "kids-scooter", name: "سكوتر أطفال", img: "kids-scooter", desc: "سكوتر ثلاثي العجلات بإضاءة. (بيانات تجريبية)", v: [["Blue",980,9,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "gaming-headset", name: "سماعة قيمنج PlayZone", img: "gaming-headset", desc: "سماعة محيطية بمايك قابل للفصل. (بيانات تجريبية)", v: [["7.1",1580,16,2054]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "gaming-mouse", name: "ماوس قيمنج PlayZone", img: "gaming-mouse", desc: "ماوس بدقة 16000 DPI. (بيانات تجريبية)", v: [["RGB",890,22,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "game-controller", name: "يد تحكم لاسلكية", img: "game-controller", desc: "يد تحكم متوافقة مع PC والموبايل. (بيانات تجريبية)", v: [["Black",1350,15,null],["White",1350,12,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "gaming-chair", name: "كرسي قيمنج PlayZone", img: "gaming-chair", desc: "كرسي مريح بدعم قطني. (بيانات تجريبية)", v: [["Black/Red",6800,5,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "rgb-keyboard", name: "كيبورد قيمنج RGB", img: "rgb-keyboard", desc: "كيبورد ميكانيكي بإضاءة لكل مفتاح. (بيانات تجريبية)", v: [["Blue Switch",1450,13,null]] },
    { s: "tech-demo", c: "gaming", b: "playzone", slug: "game-console", name: "منصة ألعاب منزلية", img: "game-console", desc: "منصة ألعاب بدقة 4K. (بيانات تجريبية)", v: [["1TB",21500,3,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "dog-bowl", name: "طبق طعام كلاب ستانلس", img: "dog-bowl", desc: "طبق ستانلس مانع للانزلاق. (بيانات تجريبية)", v: [["M",140,42,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "cat-toy", name: "لعبة قطة تفاعلية", img: "cat-toy", desc: "لعبة ريشة تفاعلية للقطط. (بيانات تجريبية)", v: [["Feather",110,50,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "pet-bed", name: "سرير حيوانات أليفة", img: "pet-bed", desc: "سرير ناعم قابل للغسل. (بيانات تجريبية)", v: [["M",520,15,null],["L",520,10,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "dog-leash", name: "مقود كلاب متين", img: "dog-leash", desc: "مقود نايلون متين بمقبض مريح. (بيانات تجريبية)", v: [["1.5m",160,35,null]] },
    { s: "rosa-demo", c: "pets", b: "petjoy", slug: "aquarium", name: "حوض سمك زجاجي", img: "aquarium", desc: "حوض زجاجي كامل بفلتر. (بيانات تجريبية)", v: [["20L",890,6,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "notebook", name: "دفتر ملاحظات جلد", img: "notebook", desc: "دفتر بغلاف جلد وورق سميك. (بيانات تجريبية)", v: [["A5",190,48,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "pen-set", name: "طقم أقلام معدنية", img: "pen-set", desc: "أقلام معدنية أنيقة في علبة هدايا. (بيانات تجريبية)", v: [["3 pcs",230,30,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "desk-organizer", name: "منظم مكتب خشبي", img: "desk-organizer", desc: "منظم مكتب بأدراج متعددة. (بيانات تجريبية)", v: [["Bamboo",310,20,null]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "office-chair", name: "كرسي مكتب شبكي", img: "office-chair", desc: "كرسي مكتب مريح بمسند قطني. (بيانات تجريبية)", v: [["Black",3900,8,5070]] },
    { s: "life-demo", c: "office", b: "officeline", slug: "whiteboard", name: "سبورة بيضاء مغناطيسية", img: "whiteboard", desc: "سبورة بيضاء مع أقلام ومساحة. (بيانات تجريبية)", v: [["90x60",740,11,null]] },
  ];
  for (const p of P) {
    if (await prisma.product.findUnique({ where: { slug: p.slug } })) continue;
    await prisma.product.create({ data: {
      sellerId: sellers[p.s], categoryId: cats[p.c], brandId: p.b ? brands[p.b] : null, name: p.name, slug: p.slug, description: p.desc, status: 'APPROVED',
      images: { create: [{ url: `/images/${p.img}.jpg`, alt: p.name, credit: credit(p.img) }] },
      variants: { create: p.v.map(([n, price, stock, cap]: any, i: number) => ({ sku: `${p.slug}-${i + 1}`.toUpperCase(), name: n, price, compareAtPrice: cap ?? null, inventory: { create: { quantity: stock } } })) },
    } });
  }
  console.log('catalog2 seeded:', await prisma.product.count());
}
