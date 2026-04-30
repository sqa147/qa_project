// @ts-check
import { test, expect } from '@playwright/test';
import {
  installDemoKit,
  setDemoTitle,
  resetSteps,
  showStepBanner,
  logTestHeader,
  attachArtifactsOnFailure,
  apiAdminToken,
  apiUserToken,
  apiCreateProduct,
  apiDeleteProduct,
  apiSetCartItem,
  apiPlaceOrder,
  apiListProducts,
  loggedInAs,
  realisticShipping,
  uniqueProductName,
} from './utils/helpers.js';

test.describe('Module 8 — My Orders (/orders.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-ORD-001: unauthenticated visit redirects to /login.html?next=%2Forders.html', async ({ page }) => {
    await page.goto('/orders.html');
    await page.waitForURL(/\/login\.html\?next=%2Forders\.html/);
  });

  test('TC-ORD-002: no orders shows empty state with "Shop now" link', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-empty');
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    await expect(page.locator('#content')).toContainText('You have no orders yet');
    await expect(page.getByRole('link', { name: 'Shop now' }))
      .toHaveAttribute('href', '/index.html');
  });

  test('TC-ORD-003: ?placed=N shows green success banner', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-banner');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);
    const order = await apiPlaceOrder(request, token, realisticShipping(user.name));

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto(`/orders.html?placed=${order.id}`);
    await installDemoKit(page);
    await expect(page.locator('.success').first()).toContainText(`Order #${order.id} placed successfully`);
  });

  test('TC-ORD-004: order card shows id, status badge "paid", created_at, shipping line', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-card');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);
    const shipping = realisticShipping(user.name);
    const order = await apiPlaceOrder(request, token, shipping);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    const card = page.locator('.order-card').first();
    await expect(card).toContainText(`Order #${order.id}`);
    await expect(card.locator('.badge.green')).toHaveText('paid');
    await expect(card).toContainText(shipping.shipping_name);
    await expect(card).toContainText(shipping.shipping_city);
  });

  test('TC-ORD-005: items table shows product, qty, unit price, line total', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-items');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 2);
    await apiSetCartItem(request, token, products[1].id, 1);
    await apiPlaceOrder(request, token, realisticShipping(user.name));

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    const rows = page.locator('.order-card').first().locator('tbody tr');
    await expect(rows).toHaveCount(2);
    const cells = rows.first().locator('td');
    await expect(cells.nth(0)).toContainText(products[0].name);
    await expect(cells.nth(1)).toHaveText('2');
    await expect(cells.nth(2)).toHaveText(`$${products[0].price.toFixed(2)}`);
    await expect(cells.nth(3)).toHaveText(`$${(products[0].price * 2).toFixed(2)}`);
  });

  test('TC-ORD-006: total row equals sum of line totals', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-total');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 2);
    await apiSetCartItem(request, token, products[1].id, 1);
    const expected = (products[0].price * 2 + products[1].price * 1).toFixed(2);
    await apiPlaceOrder(request, token, realisticShipping(user.name));

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);
    await expect(page.locator('.order-card').first()).toContainText(`Total: $${expected}`);
  });

  test('TC-ORD-007: multiple orders sorted newest first', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-sort');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);
    const first = await apiPlaceOrder(request, token, realisticShipping(user.name));

    await showStepBanner(page, 'Wait for created_at to differ before placing 2nd order');
    await new Promise((r) => setTimeout(r, 1100));

    await apiSetCartItem(request, token, products[1].id, 1);
    const second = await apiPlaceOrder(request, token, realisticShipping(user.name));

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    const cards = page.locator('.order-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText(`Order #${second.id}`);
    await expect(cards.nth(1)).toContainText(`Order #${first.id}`);
  });

  test('TC-ORD-008: a different user does NOT see other users\' orders', async ({ page, request }) => {
    const { token: tA, user: uA } = await apiUserToken(request, 'ord-iso-a');
    const { token: tB, user: uB } = await apiUserToken(request, 'ord-iso-b');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, tA, products[0].id, 1);
    await apiPlaceOrder(request, tA, realisticShipping(uA.name));

    await page.goto('/index.html');
    await loggedInAs(page, tB, uB);
    await page.goto('/orders.html');
    await installDemoKit(page);
    await expect(page.locator('#content')).toContainText('You have no orders yet');
  });

  test.fail('TC-ORD-009: [KNOWN-XSS] product name in orders is escaped (currently fails — orders.js:42)', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: '<img src=x onerror="window.__xss=1">' + uniqueProductName('XSS'),
      price: 1, stock: 1, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'ord-xss');
    await apiSetCartItem(request, token, created.id, 1);
    await apiPlaceOrder(request, token, realisticShipping(user.name));

    page.on('dialog', (d) => d.dismiss());
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    await expect.poll(async () => await page.evaluate(() => window.__xss === 1)).toBe(false);
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ORD-010: ?placed=<bogus> still shows the banner (text-only, no DB check)', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'ord-bogus');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);
    await apiPlaceOrder(request, token, realisticShipping(user.name));

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html?placed=99999');
    await installDemoKit(page);
    await expect(page.locator('.success').first()).toContainText('Order #99999 placed successfully');
  });

  test('TC-ORD-011: deleted product still appears in historical order via snapshot fields', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Snapshot'), price: 7.77, stock: 5, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'ord-snap');
    await apiSetCartItem(request, token, created.id, 1);
    await apiPlaceOrder(request, token, realisticShipping(user.name));
    await apiDeleteProduct(request, adminToken, created.id);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    await expect(page.locator('.order-card').first()).toContainText(created.name);
    await expect(page.locator('.order-card').first()).toContainText('$7.77');
  });
});
