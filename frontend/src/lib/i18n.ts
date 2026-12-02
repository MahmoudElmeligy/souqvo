import { create } from 'zustand';
const dict = {
  ar: { brand: 'سوقفو', tagline: 'سوق متعدد البائعين، كل ما تحتاجه في مكان واحد', search: 'ابحث عن منتج...', shop: 'تسوّق الآن', cats: 'الأقسام', featured: 'منتجات مختارة', add: 'أضف للسلة', egp: 'ج.م', credit: 'صورة: ', lang: 'English',
    demo: 'نسخة تجريبية ببيانات وهمية. الدفع تجريبي ولا تُسحب أي أموال.', all: 'كل المنتجات', cart: 'السلة', login: 'دخول', register: 'حساب جديد', logout: 'خروج', orders: 'طلباتي', seller: 'لوحة البائع', admin: 'لوحة الإدارة',
    sort: 'الترتيب', newest: 'الأحدث', price_asc: 'السعر: الأقل', price_desc: 'السعر: الأعلى', name: 'الاسم', instock: 'متوفر فقط', minp: 'من سعر', maxp: 'إلى سعر', brandf: 'الماركة', any: 'الكل', noresults: 'لا توجد نتائج',
    outofstock: 'غير متوفر', variant: 'الخيار', qty: 'الكمية', subtotal: 'المجموع', shipping: 'الشحن', free: 'مجاني', total: 'الإجمالي', checkout: 'إتمام الشراء', empty: 'السلة فارغة', remove: 'حذف', email: 'البريد الإلكتروني', password: 'كلمة المرور', fullname: 'الاسم الكامل',
    address: 'عنوان الشحن', phone: 'الهاتف', gov: 'المحافظة', city: 'المدينة', street: 'الشارع', card: 'رقم البطاقة (تجريبي)', cardhint: 'للنجاح: 4242 4242 4242 4242 — للرفض: 4000 0000 0000 0002', pay: 'ادفع الآن', placeorder: 'تأكيد الطلب',
    status: 'الحالة', date: 'التاريخ', paid: 'مدفوع', PENDING_PAYMENT: 'بانتظار الدفع', PAID: 'مدفوع', CANCELLED: 'ملغي', EXPIRED: 'منتهي', NEW: 'جديد', SHIPPED: 'تم الشحن', DELIVERED: 'تم التسليم', ship: 'شحن', deliver: 'تسليم', cancel: 'إلغاء',
    revenue: 'المبيعات', commission: 'عمولة المنصة', payout: 'صافي البائع', pending: 'بانتظار المراجعة', approve: 'اعتماد', reject: 'رفض', gmv: 'إجمالي المبيعات', users: 'المستخدمون', sellers: 'البائعون', products: 'المنتجات', stock: 'المخزون', demoaccts: 'حسابات تجريبية', back: 'رجوع', load: 'جارٍ التحميل...', error: 'حدث خطأ', declined: 'تم رفض البطاقة، جرّب بطاقة أخرى', success: 'تم الدفع بنجاح', orderno: 'رقم الطلب', items: 'المنتجات', yourorders: 'طلباتك', details: 'التفاصيل', mystore: 'مبيعاتي', moderation: 'مراجعة المنتجات', allorders: 'كل الطلبات', loginreq: 'سجّل الدخول أولاً', addtocart: 'تمت الإضافة للسلة', expires: 'ينتهي حجز المخزون خلال 15 دقيقة', soldby: 'البائع: ' },
  en: { brand: 'Souqvo', tagline: 'A multi-vendor marketplace with everything in one place', search: 'Search products...', shop: 'Shop now', cats: 'Categories', featured: 'Featured products', add: 'Add to cart', egp: 'EGP', credit: 'Photo: ', lang: 'العربية',
    demo: 'Demo with synthetic data. Payments are simulated and no money moves.', all: 'All products', cart: 'Cart', login: 'Sign in', register: 'Sign up', logout: 'Sign out', orders: 'My orders', seller: 'Seller dashboard', admin: 'Admin dashboard',
    sort: 'Sort', newest: 'Newest', price_asc: 'Price: low to high', price_desc: 'Price: high to low', name: 'Name', instock: 'In stock only', minp: 'Min price', maxp: 'Max price', brandf: 'Brand', any: 'Any', noresults: 'No results',
    outofstock: 'Out of stock', variant: 'Option', qty: 'Qty', subtotal: 'Subtotal', shipping: 'Shipping', free: 'Free', total: 'Total', checkout: 'Checkout', empty: 'Your cart is empty', remove: 'Remove', email: 'Email', password: 'Password', fullname: 'Full name',
    address: 'Shipping address', phone: 'Phone', gov: 'Governorate', city: 'City', street: 'Street', card: 'Card number (sandbox)', cardhint: 'Success: 4242 4242 4242 4242 — Decline: 4000 0000 0000 0002', pay: 'Pay now', placeorder: 'Place order',
    status: 'Status', date: 'Date', paid: 'Paid', PENDING_PAYMENT: 'Awaiting payment', PAID: 'Paid', CANCELLED: 'Cancelled', EXPIRED: 'Expired', NEW: 'New', SHIPPED: 'Shipped', DELIVERED: 'Delivered', ship: 'Ship', deliver: 'Deliver', cancel: 'Cancel',
    revenue: 'Sales', commission: 'Platform commission', payout: 'Seller payout', pending: 'Pending review', approve: 'Approve', reject: 'Reject', gmv: 'Gross sales', users: 'Users', sellers: 'Sellers', products: 'Products', stock: 'Stock', demoaccts: 'Demo accounts', back: 'Back', load: 'Loading...', error: 'Something went wrong', declined: 'Card declined, try another card', success: 'Payment successful', orderno: 'Order', items: 'Items', yourorders: 'Your orders', details: 'Details', mystore: 'My sales', moderation: 'Product moderation', allorders: 'All orders', loginreq: 'Please sign in first', addtocart: 'Added to cart', expires: 'Stock is reserved for 15 minutes', soldby: 'Sold by ' },
};
type L = 'ar' | 'en';
export type Key = keyof typeof dict.ar;
const initial: L = (localStorage.getItem('souqvo-lang') as L) || 'ar';
document.documentElement.lang = initial; document.documentElement.dir = initial === 'ar' ? 'rtl' : 'ltr';
export const useLang = create<{ lang: L; toggle: () => void }>((set, get) => ({
  lang: initial,
  toggle: () => { const l = get().lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('souqvo-lang', l); document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; set({ lang: l }); },
}));
export const useT = () => { const l = useLang((s) => s.lang); return (k: string) => (dict[l] as Record<string, string>)[k] ?? k; };
