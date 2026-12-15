import { test, expect } from '@playwright/test';
import { loginAsCustomer, startCheckout } from './helpers';

test.describe('security and demo boundaries', () => {
  test('login page offers only the customer demo account', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: /customer@souqvo\.demo/i })).toBeVisible();
    expect(await page.getByRole('button', { name: /seller@souqvo|admin@souqvo/i }).count()).toBe(0);
    expect(await page.getByText(/seller@souqvo|admin@souqvo/i).count()).toBe(0);
  });

  test('checkout carries the neutral no-payment notice', async ({ page }) => {
    await loginAsCustomer(page);
    await startCheckout(page);
    await expect(page.getByText(/لن يتم سحب أي مبلغ/)).toBeVisible();
  });

  test('a customer cannot reach the admin dashboard', async ({ page }) => {
    await loginAsCustomer(page);
    await page.goto('/admin');
    await expect(page.getByText('لوحة الإدارة')).toHaveCount(0);
  });
});
