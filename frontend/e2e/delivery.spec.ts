import { expect, test } from '@playwright/test';
import { Page } from '@playwright/test';

const ADMIN = { email: 'delivery@souqvo.test', password: 'Test@12345' };

/** Log in as the test-only delivery manager through the real form. */
async function loginAsStaff(page: Page) {
  await page.goto('/login');
  const email = page.getByPlaceholder('البريد الإلكتروني');
  const password = page.getByPlaceholder('كلمة المرور');
  await email.fill(ADMIN.email);
  await password.fill(ADMIN.password);
  await expect(password).toHaveValue(ADMIN.password);
  await password.press('Enter');
  await page.waitForURL(/localhost:4173\/(admin|delivery)?$/, { timeout: 20_000 });
}

test.describe('delivery board', () => {
  test('the board lists shipments and the search narrows them', async ({ page }) => {
    await loginAsStaff(page);
    await page.goto('/delivery');
    const board = page.getByRole('tablist');
    await expect(board).toBeVisible();
    // the demo seed ships several orders, so at least one card renders
    await expect(page.locator('.bg-slate-100 .bg-white').first()).toBeVisible();
    const before = await page.locator('.bg-slate-100 .bg-white').count();
    expect(before).toBeGreaterThan(0);

    const search = page.getByPlaceholder('ابحث برقم الطلب أو اسم العميل أو الهاتف');
    await search.fill('ZZZ-NO-SUCH-ORDER');
    await expect(page.getByText('لا توجد شحنات مطابقة')).toBeVisible();
    expect(await page.locator('.bg-slate-100 .bg-white').count()).toBe(0);

    await search.fill('');
    await expect(page.locator('.bg-slate-100 .bg-white').first()).toBeVisible();
    expect(await page.locator('.bg-slate-100 .bg-white').count()).toBe(before);
  });

  test('a status chip narrows the board to that status', async ({ page }) => {
    await loginAsStaff(page);
    await page.goto('/delivery');
    const delivered = page.getByRole('tab', { name: /تم التسليم/ });
    await delivered.click();
    await expect(delivered).toHaveAttribute('aria-selected', 'true');
    const cards = page.locator('.bg-slate-100 .bg-white');
    const n = await cards.count();
    expect(n).toBeGreaterThan(0);
    // every card in the filtered column sits under the DELIVERED heading
    await expect(page.locator('.bg-slate-100').first()).toContainText('تم التسليم');
    await expect(page.locator('.bg-slate-100').first()).not.toContainText('قيد التجهيز');
  });
});
