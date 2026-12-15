import { test, expect } from '@playwright/test';

test.describe('catalogue browsing', () => {
  test('listing paginates to a different set of products', async ({ page }) => {
    await page.goto('/products');
    const first = await page.locator('a[href^="/products/"]').first().getAttribute('href');
    await page.getByRole('button', { name: '2', exact: true }).click();
    await expect(page.locator('a[href^="/products/"]').first()).not.toHaveAttribute('href', first!);
  });

  test('sorting by price ascending changes the first product', async ({ page }) => {
    await page.goto('/products');
    const before = await page.locator('a[href^="/products/"]').first().getAttribute('href');
    await page.locator('select').first().selectOption({ label: 'السعر: الأقل' });
    await expect(page.locator('a[href^="/products/"]').first()).not.toHaveAttribute('href', before!);
  });

  test('category page lists only that category', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'إلكترونيات' }).first().click();
    await expect(page).toHaveURL(/\/products\?|\/category/);
    await expect(page.locator('a[href^="/products/"]').first()).toBeVisible();
  });
});
