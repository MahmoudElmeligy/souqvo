import { expect, test } from '@playwright/test';
import { loginAsCustomer } from './helpers';

/**
 * A phone is the main way this store will be used in Egypt, so the real pages
 * are checked at 390x844: nothing may scroll sideways, and the primary action
 * has to stay reachable.
 */
test.use({ viewport: { width: 390, height: 844 } });

const noSideScroll = async (page: any) => {
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth, `page scrolls sideways: ${scrollWidth} > ${clientWidth}`).toBeLessThanOrEqual(clientWidth + 1);
};

test.describe('mobile layout', () => {
  for (const path of ['/', '/products', '/deals', '/stores', '/brands']) {
    test(`${path} fits a phone without sideways scrolling`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(600);
      await noSideScroll(page);
    });
  }

  test('a product page keeps its buy button reachable', async ({ page }) => {
    await page.goto('/products');
    await page.locator('a[href^="/products/"]').first().click();
    await page.waitForURL(/\/products\/.+/);
    await page.waitForTimeout(400);
    await noSideScroll(page);
    await expect(page.getByRole('button', { name: 'أضف للسلة' })).toBeVisible();
  });

  test('the signed-in pages fit a phone too', async ({ page }) => {
    await loginAsCustomer(page);
    for (const path of ['/cart', '/orders', '/account', '/wishlist']) {
      await page.goto(path);
      await page.waitForTimeout(500);
      await noSideScroll(page);
    }
  });

  test('the header search and menu stay usable on a phone', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByPlaceholder('ابحث عن منتج...')).toBeVisible();
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('link', { name: 'كل المنتجات' })).toBeVisible();
    await noSideScroll(page);
  });
});
