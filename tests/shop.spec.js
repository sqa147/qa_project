// @ts-check
import { test, expect } from '@playwright/test';
import {
  installDemoKit,
  setDemoTitle,
  resetSteps,
  showStepBanner,
  demoFill,
  demoSelect,
  logTestHeader,
  attachArtifactsOnFailure,
  apiAdminToken,
  apiCreateProduct,
  apiDeleteProduct,
  uniqueProductName,
} from './utils/helpers.js';

test.describe('Module 4 — Shop / Home listing (/index.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    await page.goto('/index.html');
    await installDemoKit(page);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-SHP-001: initial render shows toolbar, grid, no empty note', async ({ page }) => {
    await showStepBanner(page, 'Verify shop page UI scaffolding');
    await expect(page.getByRole('heading', { name: 'Shop' })).toBeVisible();
    await expect(page.getByPlaceholder('Search products...')).toBeVisible();
    await expect(page.locator('#category')).toBeVisible();
    await expect(page.locator('#category option').first()).toHaveText('All categories');
    await expect(page.locator('#grid .product-card').first()).toBeVisible();
    await expect(page.locator('#empty')).toBeHidden();
  });

  test('TC-SHP-002: each card shows category, name, price (USD), stock badge', async ({ page }) => {
    await showStepBanner(page, 'Inspect first product card content');
    const card = page.locator('#grid .product-card').first();
    await expect(card.locator('.category')).not.toBeEmpty();
    await expect(card.locator('.name')).not.toBeEmpty();
    await expect(card.locator('.price')).toHaveText(/^\$\d+(\.\d{2})?$/);
    await expect(card.locator('.badge')).toBeVisible();
  });

  test('TC-SHP-003: out-of-stock product shows grey "Out of stock" badge', async ({ page, request }) => {
    await showStepBanner(page, 'Admin creates an out-of-stock product');
    const { token } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, token, {
      name: uniqueProductName('Out-of-stock Lamp'), price: 5, stock: 0, category: 'home',
    });

    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify badge for OOS product');
    const card = page.locator('#grid .product-card').filter({ hasText: created.name });
    await expect(card.getByText('Out of stock')).toBeVisible();
    await expect(card.locator('.badge.green')).toHaveCount(0);

    await apiDeleteProduct(request, token, created.id);
  });

  test('TC-SHP-004: clicking a card routes to /product.html?id=<id>', async ({ page }) => {
    await showStepBanner(page, 'Click first product card');
    const card = page.locator('#grid .product-card').first();
    const href = await card.getAttribute('href');
    await card.click();
    await page.waitForURL(`**${href}`);
    expect(page.url()).toContain('/product.html?id=');
  });

  test('TC-SHP-005: categories dropdown is populated from API and capitalized', async ({ page }) => {
    await showStepBanner(page, 'Inspect category dropdown options');
    const options = page.locator('#category option');
    await expect(options.first()).toHaveText('All categories');
    const count = await options.count();
    expect(count).toBeGreaterThan(1);
    for (let i = 1; i < count; i++) {
      const txt = await options.nth(i).textContent();
      expect(txt && /^[A-Z]/.test(txt)).toBeTruthy();
    }
  });

  test('TC-SHP-006: search filters by name (debounced 200ms)', async ({ page }) => {
    await demoFill(page, page.getByPlaceholder('Search products...'), 'Wireless', 'Type "Wireless" search');
    await expect(page.locator('#grid .product-card')).toHaveCount(1);
    await expect(page.locator('#grid .product-card').first().locator('.name'))
      .toContainText('Wireless Headphones');
  });

  test('TC-SHP-007: search also matches description text', async ({ page }) => {
    await demoFill(page, page.getByPlaceholder('Search products...'), 'battery', 'Type "battery" (matches description)');
    await expect(page.locator('#grid .product-card')).toHaveCount(1);
    await expect(page.locator('#grid .product-card').first().locator('.name'))
      .toContainText('Wireless Headphones');
  });

  test('TC-SHP-008: search debounce coalesces rapid keystrokes (≤ 2 requests)', async ({ page }) => {
    await showStepBanner(page, 'Count /api/products requests during typing');
    let requests = 0;
    await page.route('**/api/products?**', (route) => {
      requests++;
      route.continue();
    });
    const input = page.getByPlaceholder('Search products...');
    await input.click();
    for (const ch of 'Wireless') {
      await page.keyboard.type(ch, { delay: 30 });
    }
    await expect.poll(() => requests).toBeLessThanOrEqual(2);
  });

  test('TC-SHP-009: search with no matches shows the empty note', async ({ page }) => {
    await demoFill(page, page.getByPlaceholder('Search products...'), 'zzzqqqxxx', 'Type a no-match query');
    await expect(page.locator('#grid .product-card')).toHaveCount(0);
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#empty')).toHaveText(/No products match your search/);
  });

  test('TC-SHP-010: category filter narrows results to that category', async ({ page }) => {
    await demoSelect(page, page.locator('#category'), 'fashion', 'Filter to "fashion"');
    const cards = page.locator('#grid .product-card');
    await expect(cards.first()).toBeVisible();
    const n = await cards.count();
    for (let i = 0; i < n; i++) {
      await expect(cards.nth(i).locator('.category')).toHaveText('fashion');
    }
  });

  test('TC-SHP-011: combined search + category filter both apply', async ({ page }) => {
    await demoFill(page, page.getByPlaceholder('Search products...'), 'mat', 'Type "mat"');
    await demoSelect(page, page.locator('#category'), 'fitness', 'Filter to "fitness"');
    await expect(page.locator('#grid .product-card')).toHaveCount(1);
    await expect(page.locator('#grid .product-card').first().locator('.name'))
      .toContainText('Yoga Mat');
  });

  test('TC-SHP-012: SQL-LIKE special characters do not break the query', async ({ page }) => {
    for (const q of ["'", '%', '_', '"']) {
      await showStepBanner(page, `Type special character: ${q}`);
      await page.getByPlaceholder('Search products...').fill(q);
      await expect(page.locator('#grid')).toBeVisible();
    }
  });

  test('TC-SHP-013: XSS in product name on listing is rendered as text (safe via createTextNode)', async ({ page, request }) => {
    await showStepBanner(page, 'Admin creates product with XSS payload in name');
    const { token } = await apiAdminToken(request);
    const evil = uniqueProductName('XSS') + '<img src=x onerror="window.__xss=1">';
    const created = await apiCreateProduct(request, token, {
      name: evil, price: 1, stock: 1, category: 'qa',
    });

    const alerts = [];
    page.on('dialog', (d) => { alerts.push(d.message()); d.dismiss(); });

    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify XSS payload did not execute');
    await expect.poll(async () => await page.evaluate(() => window.__xss === 1)).toBe(false);
    expect(alerts).toEqual([]);

    await apiDeleteProduct(request, token, created.id);
  });

  test('TC-SHP-014: very long search string does not error', async ({ page }) => {
    await showStepBanner(page, 'Type 500-char search string');
    await page.getByPlaceholder('Search products...').fill('x'.repeat(500));
    await expect(page.locator('#empty')).toBeVisible();
  });

  test('TC-SHP-015: resetting category to "All categories" reloads full list', async ({ page }) => {
    await demoSelect(page, page.locator('#category'), 'fashion', 'Filter to fashion');
    const filtered = await page.locator('#grid .product-card').count();

    await demoSelect(page, page.locator('#category'), '', 'Reset to All categories');
    await expect.poll(async () => await page.locator('#grid .product-card').count())
      .toBeGreaterThan(filtered);
  });
});
