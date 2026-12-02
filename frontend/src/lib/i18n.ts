import { create } from 'zustand';
const dict = {
  ar: { brand: 'سوقفو', tagline: 'سوق متعدد البائعين، كل ما تحتاجه في مكان واحد', search: 'ابحث عن منتج...', shop: 'تسوّق الآن', cats: 'الأقسام', featured: 'منتجات مختارة', add: 'أضف للسلة', egp: 'ج.م', credit: 'صورة: ', lang: 'English',
    demo: 'نسخة تجريبية ببيانات وهمية. الدفع تجريبي ولا تُسحب أي أموال.', all: 'كل المنتجات', cart: 'السلة', login: 'دخول', register: 'حساب جديد', logout: 'خروج', orders: 'طلباتي', seller: 'لوحة البائع', admin: 'لوحة الإدارة',
    sort: 'الترتيب', newest: 'الأحدث', price_asc: 'السعر: الأقل', price_desc: 'السعر: الأعلى', name: 'الاسم', instock: 'متوفر فقط', minp: 'من سعر', maxp: 'إلى سعر', brandf: 'الماركة', any: 'الكل', noresults: 'لا توجد نتائج',
    outofstock: 'غير متوفر', variant: 'الخيار', qty: 'الكمية', subtotal: 'المجموع', shipping: 'الشحن', free: 'مجاني', total: 'الإجمالي', checkout: 'إتمام الشراء', empty: 'السلة فارغة', remove: 'حذف', email: 'البريد الإلكتروني', password: 'كلمة المرور', fullname: 'الاسم الكامل',
    address: 'عنوان الشحن', phone: 'الهاتف', gov: 'المحافظة', city: 'المدينة', street: 'الشارع', card: 'رقم البطاقة (تجريبي)', cardhint: 'للنجاح: 4242 4242 4242 4242 — للرفض: 4000 0000 0000 0002', pay: 'ادفع الآن', placeorder: 'تأكيد الطلب',
    status: 'الحالة', date: 'التاريخ', paid: 'مدفوع', PENDING_PAYMENT: 'بانتظار الدفع', PAID: 'مدفوع', CANCELLED: 'ملغي', EXPIRED: 'منتهي', NEW: 'جديد', SHIPPED: 'تم الشحن', DELIVERED: 'تم التسليم', ship: 'شحن', deliver: 'تسليم', cancel: 'إلغاء',
    revenue: 'المبيعات', commission: 'عمولة المنصة', payout: 'صافي البائع', pending: 'بانتظار المراجعة', approve: 'اعتماد', reject: 'رفض', gmv: 'إجمالي المبيعات', users: 'المستخدمون', sellers: 'البائعون', products: 'المنتجات', stock: 'المخزون', demoaccts: 'حسابات تجريبية', back: 'رجوع', load: 'جارٍ التحميل...', error: 'حدث خطأ', declined: 'تم رفض البطاقة، جرّب بطاقة أخرى', success: 'تم الدفع بنجاح', orderno: 'رقم الطلب', items: 'المنتجات', yourorders: 'طلباتك', details: 'التفاصيل', mystore: 'مبيعاتي', moderation: 'مراجعة المنتجات', allorders: 'كل الطلبات', loginreq: 'سجّل الدخول أولاً', addtocart: 'تمت الإضافة للسلة', expires: 'ينتهي حجز المخزون خلال 15 دقيقة', soldby: 'البائع: ',
    wishlist: 'المفضلة', compare: 'المقارنة', addwish: 'أضف للمفضلة', inwish: 'في المفضلة', addcompare: 'قارن', incomapre: 'في المقارنة', comparenow: 'عرض المقارنة', clearcompare: 'مسح المقارنة',
    reviews: 'التقييمات', writereview: 'اكتب تقييمك', rating: 'التقييم', reviewtitle: 'عنوان (اختياري)', reviewbody: 'رأيك في المنتج', sendreview: 'إرسال التقييم', reviewpending: 'شكراً! سيظهر تقييمك بعد المراجعة.', noreviews: 'لا توجد تقييمات بعد',
    coupon: 'كود الخصم', apply: 'تطبيق', discount: 'الخصم', couponok: 'تم تطبيق الكوبون', couponbad: 'كود غير صالح',
    tracking: 'تتبع الشحنة', carrier: 'شركة الشحن', trackno: 'رقم التتبع', PREPARING: 'قيد التجهيز', PICKED_UP: 'تم الاستلام من البائع', IN_TRANSIT: 'في الطريق', OUT_FOR_DELIVERY: 'خرج للتوصيل', FAILED: 'فشل التوصيل', noshipment: 'لم تُنشأ الشحنة بعد',
    returns: 'الإرجاع', requestreturn: 'طلب إرجاع', reason: 'السبب', sendrequest: 'إرسال الطلب', returnssent: 'تم إرسال طلب الإرجاع', REQUESTED: 'مطلوب', APPROVED: 'مقبول', REJECTED: 'مرفوض', REFUNDED: 'تم الرد',
    notifications: 'الإشعارات', markread: 'تحديد الكل كمقروء', nonotif: 'لا إشعارات',
    support: 'الدعم', tickets: 'التذاكر', newticket: 'تذكرة جديدة', subject: 'الموضوع', message: 'الرسالة', send: 'إرسال', OPEN: 'مفتوحة', ANSWERED: 'تم الرد', CLOSED: 'مغلقة', reply: 'رد', staff: 'الدعم', you: 'أنت',
    delivery: 'لوحة التوصيل', advance: 'التالي', createshipment: 'إنشاء شحنة', carrierph: 'شركة الشحن', trackph: 'رقم التتبع',
    payouts: 'المستحقات', earnings: 'الأرباح الشهرية', period: 'الشهر', gross: 'الإجمالي', net: 'الصافي', createpayout: 'إنشاء دفعة', markpaid: 'تم الدفع', PENDING: 'قيد المعالجة', reference: 'المرجع',
    couponsadmin: 'الكوبونات', code: 'الكود', kind: 'النوع', value: 'القيمة', PERCENT: 'نسبة %', FIXED: 'مبلغ ثابت', minsub: 'أقل مجموع', maxuses: 'أقصى استخدام', active: 'مفعّل', createcoupon: 'إنشاء كوبون', used: 'مستخدم',
    returnsadmin: 'طلبات الإرجاع', ticketsadmin: 'تذاكر الدعم', audit: 'سجل المراجعة', action: 'الإجراء', reviewsadmin: 'مراجعة التقييمات', close: 'إغلاق', answer: 'رد',
    myreturns: 'طلبات الإرجاع', nowish: 'المفضلة فارغة', nocompare: 'أضف منتجات للمقارنة من صفحة المنتج', price: 'السعر', product: 'المنتج', availability: 'التوفر', category: 'القسم', sellerf: 'البائع', myaccount: 'حسابي',
    deals: 'الخصومات', off: 'خصم', dealsub: 'أفضل العروض والتخفيضات الحالية', dealends: 'لفترة محدودة' },
  en: { brand: 'Souqvo', tagline: 'A multi-vendor marketplace with everything in one place', search: 'Search products...', shop: 'Shop now', cats: 'Categories', featured: 'Featured products', add: 'Add to cart', egp: 'EGP', credit: 'Photo: ', lang: 'العربية',
    demo: 'Demo with synthetic data. Payments are simulated and no money moves.', all: 'All products', cart: 'Cart', login: 'Sign in', register: 'Sign up', logout: 'Sign out', orders: 'My orders', seller: 'Seller dashboard', admin: 'Admin dashboard',
    sort: 'Sort', newest: 'Newest', price_asc: 'Price: low to high', price_desc: 'Price: high to low', name: 'Name', instock: 'In stock only', minp: 'Min price', maxp: 'Max price', brandf: 'Brand', any: 'Any', noresults: 'No results',
    outofstock: 'Out of stock', variant: 'Option', qty: 'Qty', subtotal: 'Subtotal', shipping: 'Shipping', free: 'Free', total: 'Total', checkout: 'Checkout', empty: 'Your cart is empty', remove: 'Remove', email: 'Email', password: 'Password', fullname: 'Full name',
    address: 'Shipping address', phone: 'Phone', gov: 'Governorate', city: 'City', street: 'Street', card: 'Card number (sandbox)', cardhint: 'Success: 4242 4242 4242 4242 — Decline: 4000 0000 0000 0002', pay: 'Pay now', placeorder: 'Place order',
    status: 'Status', date: 'Date', paid: 'Paid', PENDING_PAYMENT: 'Awaiting payment', PAID: 'Paid', CANCELLED: 'Cancelled', EXPIRED: 'Expired', NEW: 'New', SHIPPED: 'Shipped', DELIVERED: 'Delivered', ship: 'Ship', deliver: 'Deliver', cancel: 'Cancel',
    revenue: 'Sales', commission: 'Platform commission', payout: 'Seller payout', pending: 'Pending review', approve: 'Approve', reject: 'Reject', gmv: 'Gross sales', users: 'Users', sellers: 'Sellers', products: 'Products', stock: 'Stock', demoaccts: 'Demo accounts', back: 'Back', load: 'Loading...', error: 'Something went wrong', declined: 'Card declined, try another card', success: 'Payment successful', orderno: 'Order', items: 'Items', yourorders: 'Your orders', details: 'Details', mystore: 'My sales', moderation: 'Product moderation', allorders: 'All orders', loginreq: 'Please sign in first', addtocart: 'Added to cart', expires: 'Stock is reserved for 15 minutes', soldby: 'Sold by ',
    wishlist: 'Wishlist', compare: 'Compare', addwish: 'Add to wishlist', inwish: 'In wishlist', addcompare: 'Compare', incomapre: 'In compare', comparenow: 'View comparison', clearcompare: 'Clear comparison',
    reviews: 'Reviews', writereview: 'Write a review', rating: 'Rating', reviewtitle: 'Title (optional)', reviewbody: 'Your review', sendreview: 'Submit review', reviewpending: 'Thanks! Your review appears after moderation.', noreviews: 'No reviews yet',
    coupon: 'Coupon code', apply: 'Apply', discount: 'Discount', couponok: 'Coupon applied', couponbad: 'Invalid code',
    tracking: 'Shipment tracking', carrier: 'Carrier', trackno: 'Tracking number', PREPARING: 'Preparing', PICKED_UP: 'Picked up', IN_TRANSIT: 'In transit', OUT_FOR_DELIVERY: 'Out for delivery', FAILED: 'Delivery failed', noshipment: 'No shipment yet',
    returns: 'Returns', requestreturn: 'Request return', reason: 'Reason', sendrequest: 'Send request', returnssent: 'Return request sent', REQUESTED: 'Requested', APPROVED: 'Approved', REJECTED: 'Rejected', REFUNDED: 'Refunded',
    notifications: 'Notifications', markread: 'Mark all read', nonotif: 'No notifications',
    support: 'Support', tickets: 'Tickets', newticket: 'New ticket', subject: 'Subject', message: 'Message', send: 'Send', OPEN: 'Open', ANSWERED: 'Answered', CLOSED: 'Closed', reply: 'Reply', staff: 'Support', you: 'You',
    delivery: 'Delivery board', advance: 'Advance', createshipment: 'Create shipment', carrierph: 'Carrier', trackph: 'Tracking number',
    payouts: 'Payouts', earnings: 'Monthly earnings', period: 'Month', gross: 'Gross', net: 'Net', createpayout: 'Create payout', markpaid: 'Mark paid', PENDING: 'Pending', reference: 'Reference',
    couponsadmin: 'Coupons', code: 'Code', kind: 'Kind', value: 'Value', PERCENT: 'Percent %', FIXED: 'Fixed amount', minsub: 'Min subtotal', maxuses: 'Max uses', active: 'Active', createcoupon: 'Create coupon', used: 'Used',
    returnsadmin: 'Return requests', ticketsadmin: 'Support tickets', audit: 'Audit log', action: 'Action', reviewsadmin: 'Review moderation', close: 'Close', answer: 'Reply',
    myreturns: 'My returns', nowish: 'Your wishlist is empty', nocompare: 'Add products to compare from a product page', price: 'Price', product: 'Product', availability: 'Availability', category: 'Category', sellerf: 'Seller', myaccount: 'My account',
    deals: 'Deals', off: 'off', dealsub: 'The best current offers and discounts', dealends: 'For a limited time' },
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
