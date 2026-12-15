import { test, expect } from '@playwright/test';
import { loginAsCustomer, openFirstProduct, startCheckout } from './helpers';

test.describe('buyer journey', () => {
  test('home renders the Arabic RTL storefront with products and categories', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
    expect(await page.locator('a[href^="/products/"]').count()).toBeGreaterThan(5);
    await expect(page.getByRole('link', { name: 'كل المنتجات' })).toBeVisible();
  });

  test('header search leads to a results page with product cards', async ({ page }) => {
    await page.goto('/');
    const box = page.getByPlaceholder('ابحث عن منتج...');
    await box.fill('حوض');
    await box.press('Enter');
    await expect(page).toHaveURL(/\/search|\/products/);
    await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
  });

  test('product page shows price, stock and the image credit line', async ({ page }) => {
    await openFirstProduct(page);
    await expect(page.getByText(/ج\.م/).first()).toBeVisible();
    await expect(page.getByText(/المخزون:/).first()).toBeVisible();
    await expect(page.getByText(/^صورة:/).first()).toBeVisible();
  });

  test('a signed-in customer can add to cart, check out, pay and see the order', async ({ page }) => {
    await loginAsCustomer(page);
    await startCheckout(page);

    // Sandbox payment step: neutral no-payment notice, then pay with the sandbox card.
    await expect(page.getByText(/لن يتم سحب أي مبلغ/)).toBeVisible();
    await page.getByRole('button', { name: 'ادفع الآن' }).click();
    await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+/);
    await expect(page.getByText('مدفوع').first()).toBeVisible();
  });
});
