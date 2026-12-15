import { test, expect } from '@playwright/test';

test.describe('storefront pages', () => {
  test('a store page shows its description and products', async ({ page }) => {
    await page.goto('/stores');
    await expect(page.getByRole('link', { name: /متجر التقنية|متجر الحياة/ }).first()).toBeVisible();
    await page.goto('/stores/tech-demo');
    await expect(page.getByRole('heading', { name: 'متجر التقنية' })).toBeVisible();
    await expect(page.getByText(/كل ما يخص التقنية/)).toBeVisible();
    await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
  });
});
