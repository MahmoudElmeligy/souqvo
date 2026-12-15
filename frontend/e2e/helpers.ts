import { Page, expect } from '@playwright/test';

export const DEMO = { email: 'customer@souqvo.demo', password: 'Demo@12345' };

/** Log in through the real login form with the seeded demo customer. */
export async function loginAsCustomer(page: Page) {
  await page.goto('/login');
  const email = page.getByPlaceholder('البريد الإلكتروني');
  const password = page.getByPlaceholder('كلمة المرور');
  await email.fill(DEMO.email);
  await password.fill(DEMO.password);
  await expect(password).toHaveValue(DEMO.password);
  await password.press('Enter');
  await page.waitForURL('http://localhost:4173/', { timeout: 20_000 });
}

/** Open the first product card from the listing page and return its name. */
export async function openFirstProduct(page: Page) {
  await page.goto('/products');
  const first = page.locator('a[href^="/products/"]').first();
  const href = await first.getAttribute('href');
  await first.click();
  await page.waitForURL(new RegExp(`${href}$`));
  return href;
}

/** Add the first product to the cart and place the order, stopping at the pay step. */
export async function startCheckout(page: Page) {
  await openFirstProduct(page);
  await page.getByRole('button', { name: 'أضف للسلة' }).click();
  await page.goto('/cart');
  await page.getByRole('link', { name: 'إتمام الشراء' }).click();
  await page.waitForTimeout(800);
  const street = page.getByPlaceholder('الشارع');
  if (await street.count()) {
    await page.getByPlaceholder('الاسم الكامل').fill('محمود');
    await page.getByPlaceholder('الهاتف').fill('01000000000');
    await page.getByPlaceholder('المدينة').fill('الجيزة');
    await street.fill('شارع الهرم');
  }
  await page.getByRole('button', { name: 'تأكيد الطلب' }).click();
  await expect(page.getByRole('button', { name: 'ادفع الآن' })).toBeVisible();
}
