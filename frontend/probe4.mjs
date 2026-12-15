import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await b.newPage();
const errs = [];
p.on('response', async r => { if (r.url().includes('/api/') && r.status() >= 400) errs.push(r.status()+' '+r.url()+' :: '+(await r.text()).slice(0,160)); });
await p.goto('http://localhost:4173/login', { waitUntil:'networkidle' });
await p.getByPlaceholder('البريد الإلكتروني').fill('customer@souqvo.demo');
await p.getByPlaceholder('كلمة المرور').fill('Demo@12345');
await p.getByPlaceholder('كلمة المرور').press('Enter');
await p.waitForURL('http://localhost:4173/', { timeout: 20000 });
await p.goto('http://localhost:4173/products', { waitUntil:'networkidle' });
await p.locator('a[href^="/products/"]').first().click(); await p.waitForLoadState('networkidle');
await p.getByRole('button', { name: 'أضف للسلة' }).click();
await p.goto('http://localhost:4173/cart', { waitUntil:'networkidle' });
await p.getByRole('link', { name: 'إتمام الشراء' }).click(); await p.waitForLoadState('networkidle');
await p.waitForTimeout(800);
if (await p.getByPlaceholder('الشارع').count()) {
  await p.getByPlaceholder('الاسم الكامل').fill('محمود');
  await p.getByPlaceholder('الهاتف').fill('01000000000');
  await p.getByPlaceholder('المدينة').fill('الجيزة');
  await p.getByPlaceholder('الشارع').fill('شارع الهرم');
}
await p.getByRole('button', { name: 'تأكيد الطلب' }).click();
await p.waitForTimeout(3000);
const body = (await p.locator('body').innerText()).replace(/\n/g,' | ').slice(0,500);
console.log(JSON.stringify({errs, body}, null, 1));
await b.close();
