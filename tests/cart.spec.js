// @ts-check
import { test, expect } from '@playwright/test';
import {
  installDemoKit,
  setDemoTitle,
  resetSteps,
  showStepBanner,
  demoClick,
  demoChange,
  logTestHeader,
  attachArtifactsOnFailure,
  apiAdminToken,
  apiUserToken,
  apiCreateProduct,
  apiDeleteProduct,
  apiSetCartItem,
  apiListProducts,
  loggedInAs,
  setupConfirmHandler,
  setupAlertHandler,
  uniqueProductName,
} from './utils/helpers.js';

test.describe('Module 6 — Cart (/cart.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-CRT-001: unauthenticated visit redirects to /login.html?next=%2Fcart.html', async ({ page }) => {
    await page.goto('/cart.html');
    await page.waitForURL(/\/login\.html\?next=%2Fcart\.html/);
  });

  test('TC-CRT-002: empty cart shows empty state with "Start shopping" link', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-empty');
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify empty-cart UI');
    await expect(page.locator('#content')).toContainText('Your cart is empty');
    await expect(page.getByRole('link', { name: 'Start shopping' }))
      .toHaveAttribute('href', '/index.html');
  });

  test('TC-CRT-003: populated cart renders rows + summary + totals', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-pop');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify row + summary contents');
    await expect(page.locator('.cart-item')).toHaveCount(1);
    await expect(page.locator('.cart-item .qty')).toHaveValue('2');
    await expect(page.locator('.summary')).toContainText('Subtotal');
    await expect(page.locator('.summary')).toContainText('Free');
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear cart' })).toBeVisible();
  });

  test('TC-CRT-004: subtotal equals sum of (price × qty)', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-sub');
    const products = await apiListProducts(request);
    const a = products[0], b = products[1];
    await apiSetCartItem(request, token, a.id, 2);
    await apiSetCartItem(request, token, b.id, 1);
    const expected = (a.price * 2 + b.price * 1).toFixed(2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await expect(page.locator('.summary .total')).toContainText(`$${expected}`);
  });

  test('TC-CRT-005: changing qty calls API and re-renders with new total + nav badge', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-qty');
    const products = await apiListProducts(request);
    const target = products.find((p) => p.stock >= 4);
    await apiSetCartItem(request, token, target.id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await demoChange(page, page.locator('.cart-item .qty').first(), '3', 'Change qty to 3');
    await expect(page.locator('.cart-item .qty').first()).toHaveValue('3');
    await expect(page.locator('header.navbar .cart-count')).toHaveText('3');
    const expected = (target.price * 3).toFixed(2);
    await expect(page.locator('.summary .total')).toContainText(`$${expected}`);
  });

  test('TC-CRT-006: setting qty to 0 is floored to 1 client-side', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-zero');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await demoChange(page, page.locator('.cart-item .qty').first(), '0', 'Try qty=0 — floored to 1');
    await expect(page.locator('.cart-item .qty').first()).toHaveValue('1');
  });

  test('TC-CRT-007: qty exceeding stock surfaces an alert', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Stock5'), price: 5, stock: 5, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'cart-over');
    await apiSetCartItem(request, token, created.id, 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    const alerts = [];
    setupAlertHandler(page, alerts);
    await page.locator('.cart-item .qty').first().evaluate((el) => el.removeAttribute('max'));
    await demoChange(page, page.locator('.cart-item .qty').first(), '10', 'Try qty=10 (stock 5) — expect alert');

    await expect.poll(() => alerts.find((m) => /Only 5 in stock/.test(m))).toBeTruthy();
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-CRT-008: Remove deletes the row and re-renders', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-rm');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);
    await apiSetCartItem(request, token, products[1].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);
    await expect(page.locator('.cart-item')).toHaveCount(2);

    await demoClick(page, page.locator('.cart-item').first().getByRole('button', { name: 'Remove' }), 'Click Remove on first row');
    await expect(page.locator('.cart-item')).toHaveCount(1);
    await expect(page.locator('header.navbar .cart-count')).toHaveText('1');
  });

  test('TC-CRT-009: removing the last item shows empty state', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-last');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await demoClick(page, page.getByRole('button', { name: 'Remove' }), 'Remove the only row');
    await expect(page.locator('#content')).toContainText('Your cart is empty');
  });

  test('TC-CRT-010: Clear cart confirm dismissed keeps items', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-clear-no');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    setupConfirmHandler(page, false);
    await demoClick(page, page.getByRole('button', { name: 'Clear cart' }), 'Click Clear, dismiss confirm');
    await expect(page.locator('.cart-item')).toHaveCount(1);
  });

  test('TC-CRT-011: Clear cart confirm accepted empties the cart', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-clear-yes');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);
    await apiSetCartItem(request, token, products[1].id, 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    setupConfirmHandler(page, true);
    await demoClick(page, page.getByRole('button', { name: 'Clear cart' }), 'Clear cart and accept confirm');
    await expect(page.locator('#content')).toContainText('Your cart is empty');
    await expect(page.locator('header.navbar .cart-count')).toHaveCount(0);
  });

  test('TC-CRT-012: Checkout button navigates to /checkout.html', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-co');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await demoClick(page, page.getByRole('button', { name: 'Checkout' }), 'Click Checkout');
    await page.waitForURL('**/checkout.html');
  });

  test('TC-CRT-013: cart-item name link navigates to product detail', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'cart-link');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await demoClick(page, page.locator('.cart-item a').first(), 'Click product-name link');
    await page.waitForURL(`**/product.html?id=${products[0].id}`);
  });

  test('TC-CRT-014: large quantities (within stock) display correctly', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Bulk'), price: 1.25, stock: 9999, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'cart-big');
    await apiSetCartItem(request, token, created.id, 1234);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/cart.html');
    await installDemoKit(page);

    await expect(page.locator('.cart-item .qty')).toHaveValue('1234');
    await expect(page.locator('.summary .total')).toContainText(`$${(1.25 * 1234).toFixed(2)}`);

    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-CRT-015: invalid token shows error in #content (no crash)', async ({ page }) => {
    await page.goto('/index.html');
    await page.evaluate(() => {
      localStorage.setItem('shop_token', 'bogus.invalid.token');
      localStorage.setItem('shop_user', JSON.stringify({ id: 1, name: 'Ali Khan', role: 'user' }));
    });
    await page.goto('/cart.html');
    await installDemoKit(page);
    await expect(page.locator('#content .error')).toBeVisible();
  });
});
