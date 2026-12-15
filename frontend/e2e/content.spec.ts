import { test, expect } from '@playwright/test';

test.describe('platform content on the storefront', () => {
  test('home shows the active banner strip from the admin', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('توصيل مجاني للطلبات فوق 1500 ج.م')).toBeVisible();
  });

  test('a published page renders and an unknown page says so', async ({ page }) => {
    await page.goto('/pages/about');
    await expect(page.getByRole('heading', { name: 'عن سوقفو' })).toBeVisible();
    await page.goto('/pages/does-not-exist');
    await expect(page.getByText('الصفحة غير موجودة')).toBeVisible();
  });
});
