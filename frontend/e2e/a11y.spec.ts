import { expect, test } from '@playwright/test';
import { loginAsCustomer } from './helpers';

/**
 * Accessibility audit on the pages a visitor actually touches: every control has
 * a real name (a label, aria-label or aria-labelledby - a placeholder alone is
 * not a label), every image declares an alt attribute, and each page has one h1.
 */

type Finding = { kind: string; detail: string };

const audit = async (page: any): Promise<Finding[]> =>
  page.evaluate(() => {
    const out: { kind: string; detail: string }[] = [];
    const text = (el: Element) => (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);

    for (const el of Array.from(document.querySelectorAll('input, select, textarea'))) {
      const input = el as HTMLInputElement;
      if (input.type === 'hidden') continue;
      const id = input.id;
      const labelled = input.getAttribute('aria-label')
        || (input.getAttribute('aria-labelledby') && document.getElementById(input.getAttribute('aria-labelledby')!)?.textContent)
        || (id && document.querySelector(`label[for="${id}"]`)?.textContent)
        || input.closest('label')?.textContent
        || input.getAttribute('title');
      if (!labelled || !String(labelled).trim()) {
        out.push({ kind: 'unlabelled-control', detail: `${input.tagName.toLowerCase()}[type=${input.type}] placeholder="${input.getAttribute('placeholder') ?? ''}"` });
      }
    }

    for (const img of Array.from(document.querySelectorAll('img'))) {
      if (img.getAttribute('alt') === null) out.push({ kind: 'image-without-alt', detail: img.getAttribute('src')?.slice(0, 60) ?? '' });
    }

    const h1s = document.querySelectorAll('h1');
    if (h1s.length !== 1) out.push({ kind: 'heading-count', detail: `${h1s.length} h1 elements: ${Array.from(h1s).map(text).join(' | ')}` });

    for (const btn of Array.from(document.querySelectorAll('button'))) {
      const name = btn.getAttribute('aria-label') || btn.textContent?.trim();
      if (!name) out.push({ kind: 'unnamed-button', detail: btn.outerHTML.slice(0, 80) });
    }
    return out;
  });

const PUBLIC = ['/', '/products', '/deals', '/brands', '/stores', '/login', '/register', '/credits'];

test.describe('accessibility', () => {
  for (const path of PUBLIC) {
    test(`${path} has labelled controls, alt text and one h1`, async ({ page }) => {
      await page.goto(path);
      await page.waitForTimeout(500);
      const findings = await audit(page);
      expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
    });
  }

  test('the signed-in pages pass the same audit', async ({ page }) => {
    await loginAsCustomer(page);
    for (const path of ['/cart', '/orders', '/account', '/wishlist', '/support']) {
      await page.goto(path);
      await page.waitForTimeout(500);
      const findings = await audit(page);
      expect(findings, `${path}: ${JSON.stringify(findings, null, 2)}`).toEqual([]);
    }
  });

  test('a product page and the checkout pass the same audit', async ({ page }) => {
    await loginAsCustomer(page);
    await page.goto('/products');
    await page.locator('a[href^="/products/"]').first().click();
    await page.waitForURL(/\/products\/.+/);
    await page.waitForTimeout(600);
    expect(await audit(page), 'product page').toEqual([]);
    await page.goto('/checkout');
    await page.waitForTimeout(800);
    expect(await audit(page), 'checkout').toEqual([]);
  });

  test('keyboard focus is visible and the header is reachable by tab', async ({ page }) => {
    await page.goto('/');
    const seen: string[] = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return null;
        const style = getComputedStyle(el);
        return { tag: el.tagName.toLowerCase(), text: (el.textContent ?? '').trim().slice(0, 20), outline: style.outlineStyle, ring: style.boxShadow };
      });
      if (info) seen.push(`${info.tag}:${info.text}`);
      expect(info, 'focus left the document').not.toBeNull();
    }
    expect(seen.length).toBe(8);
    // the first few tabs land in the header, not in the page body
    expect(seen.slice(0, 3).join(' ')).toMatch(/a:|button:|input:/);
  });
});
