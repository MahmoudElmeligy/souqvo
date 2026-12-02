import { create } from 'zustand';
const dict = {
  ar: { brand:'سوقفو', tagline:'سوق متعدد البائعين، كل ما تحتاجه في مكان واحد', search:'ابحث عن منتج...', shop:'تسوّق الآن', cats:'الأقسام', featured:'منتجات مختارة', add:'أضف للسلة', egp:'ج.م', credit:'صورة: ', lang:'English',
    electronics:'إلكترونيات', headphones:'سماعات لاسلكية', smartwatch:'ساعة ذكية', sneakers:'حذاء رياضي أبيض', coffee:'ماكينة قهوة', yoga:'سجادة يوجا', sunglasses:'نظارة شمسية', demo:'بيانات عرض توضيحية، سيتم ربطها بالـ API' },
  en: { brand:'Souqvo', tagline:'A multi-vendor marketplace with everything in one place', search:'Search products...', shop:'Shop now', cats:'Categories', featured:'Featured products', add:'Add to cart', egp:'EGP', credit:'Photo: ', lang:'العربية',
    electronics:'Electronics', headphones:'Wireless headphones', smartwatch:'Smart watch', sneakers:'White sneakers', coffee:'Coffee maker', yoga:'Yoga mat', sunglasses:'Sunglasses', demo:'Demo data, to be wired to the API' },
};
type L = 'ar'|'en';
export const useLang = create<{lang:L;toggle:()=>void}>((set,get)=>({lang:'ar',toggle:()=>{const l=get().lang==='ar'?'en':'ar';document.documentElement.lang=l;document.documentElement.dir=l==='ar'?'rtl':'ltr';set({lang:l});}}));
export const useT = () => { const l = useLang(s=>s.lang); return (k: keyof typeof dict.ar) => dict[l][k]; };
