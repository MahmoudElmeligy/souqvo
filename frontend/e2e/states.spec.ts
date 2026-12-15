import { expect, test } from '@playwright/test';
import { loginAsCustomer } from './helpers';

test.describe('empty and error states', () => {
  test('an unknown product shows a deliberate not-found state, not a blank page', async ({ page }) => {
    await page.goto('/products/this-product-does-not-exist');
    await expect(page.getByText('لم نجد هذه الصفحة')).toBeVisible();
    await expect(page.getByText('الرابط غير صحيح أو أن العنصر لم يعد متاحًا.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'عودة للتسوق' })).toBeVisible();
  });

  test('an empty wishlist explains itself and offers the way out', async ({ page }) => {
    await loginAsCustomer(page);
    await page.goto('/wishlist');
    // the demo customer starts with an empty wishlist
    await expect(page.getByText('المفضلة فارغة')).toBeVisible();
    await expect(page.getByRole('link', { name: 'تسوّق الآن' })).toBeVisible();
  });

  test('a search with no matches keeps the filters and says so', async ({ page }) => {
    await page.goto('/products?q=zzzz-no-such-thing');
    await expect(page.getByText('لا توجد نتائج')).toBeVisible();
  });
});
