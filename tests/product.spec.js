// @ts-check
import { test, expect } from '@playwright/test';
import {
  installDemoKit,
  setDemoTitle,
  resetSteps,
  showStepBanner,
  demoClick,
  demoFill,
  logTestHeader,
  attachArtifactsOnFailure,
  apiAdminToken,
  apiUserToken,
  apiCreateProduct,
  apiDeleteProduct,
  apiSetCartItem,
  apiGetCart,
  apiListProducts,
  loggedInAs,
  uniqueProductName,
} from './utils/helpers.js';

test.describe('Module 5 — Product detail (/product.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-PRD-001: detail page renders all expected elements for a valid id', async ({ page, request }) => {
    await showStepBanner(page, 'Pick a real product from API');
    const products = await apiListProducts(request);
    const target = products.find((p) => p.stock > 0) || products[0];

    await page.goto(`/product.html?id=${target.id}`);
    await installDemoKit(page);

    await showStepBanner(page, 'Verify all detail-page elements');
    await expect(page.getByRole('heading', { name: target.name })).toBeVisible();
    await expect(page.locator('img').first()).toBeVisible();
    await expect(page.getByLabel('Quantity')).toHaveValue('1');
    await expect(page.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
    await expect(page.getByRole('link', { name: /Back to shop/ })).toBeVisible();
  });

  test('TC-PRD-002: missing ?id parameter shows "No product specified."', async ({ page }) => {
    await page.goto('/product.html');
    await installDemoKit(page);
    await expect(page.locator('#content .error')).toHaveText('No product specified.');
  });

  test('TC-PRD-003: unknown id shows server "Product not found"', async ({ page }) => {
    await page.goto('/product.html?id=99999999');
    await installDemoKit(page);
    await expect(page.locator('#content .error')).toContainText('Product not found');
  });

  test('TC-PRD-004: out-of-stock disables qty input and Add button', async ({ page, request }) => {
    await showStepBanner(page, 'Admin creates an out-of-stock product');
    const { token } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, token, {
      name: uniqueProductName('OOS'), price: 1, stock: 0, category: 'qa',
    });
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await showStepBanner(page, 'Verify qty + Add button are disabled');
    await expect(page.getByLabel('Quantity')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await expect(page.getByText('Out of stock')).toBeVisible();

    await apiDeleteProduct(request, token, created.id);
  });

  test('TC-PRD-005: qty input min=1 and max=stock attributes match product stock', async ({ page, request }) => {
    const { token } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, token, {
      name: uniqueProductName('Stock7'), price: 10, stock: 7, category: 'qa',
    });
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await showStepBanner(page, 'Inspect min/max attributes');
    await expect(page.getByLabel('Quantity')).toHaveAttribute('min', '1');
    await expect(page.getByLabel('Quantity')).toHaveAttribute('max', '7');

    await apiDeleteProduct(request, token, created.id);
  });

  test('TC-PRD-006: Add to cart while logged out redirects to /login.html?next=...', async ({ page, request }) => {
    const products = await apiListProducts(request);
    const id = products[0].id;
    await page.goto(`/product.html?id=${id}`);
    await installDemoKit(page);

    await demoClick(page, page.getByRole('button', { name: 'Add to cart' }), 'Click Add while logged out');
    await page.waitForURL(/\/login\.html\?next=/);
    expect(page.url()).toContain(`next=%2Fproduct.html%3Fid%3D${id}`);
  });

  test('TC-PRD-007: logged-in Add to cart succeeds and updates nav badge', async ({ page, request }) => {
    await showStepBanner(page, 'Register Sara Ahmed as fresh user');
    const { token, user } = await apiUserToken(request, 'prd-add');
    const products = await apiListProducts(request);
    const target = products.find((p) => p.stock >= 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto(`/product.html?id=${target.id}`);
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Quantity'), '2', 'Set quantity to 2');
    await demoClick(page, page.getByRole('button', { name: 'Add to cart' }), 'Click Add to cart');

    await showStepBanner(page, 'Verify success feedback and nav badge');
    await expect(page.locator('#feedback .success')).toContainText('Added to cart');
    await expect(page.locator('header.navbar .cart-count')).toHaveText('2');
  });

  test('TC-PRD-008: re-adding from product page is cumulative', async ({ page, request }) => {
    await showStepBanner(page, 'Cart already has qty 2; will add 3 more → expect 5');
    const { token, user } = await apiUserToken(request, 'prd-cum');
    const products = await apiListProducts(request);
    const target = products.find((p) => p.stock >= 5);
    await apiSetCartItem(request, token, target.id, 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto(`/product.html?id=${target.id}`);
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Quantity'), '3', 'Add 3 more');
    await demoClick(page, page.getByRole('button', { name: 'Add to cart' }), 'Click Add');
    await expect(page.locator('#feedback .success')).toBeVisible();

    const cart = await apiGetCart(request, token);
    const line = cart.items.find((i) => i.product_id === target.id);
    expect(line.quantity).toBe(5);
  });

  test('TC-PRD-009: adding qty exceeding stock shows server error', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Limited'), price: 5, stock: 2, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'prd-overflow');

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await showStepBanner(page, 'Bypass HTML5 max attribute and submit qty=5');
    await page.getByLabel('Quantity').evaluate((el) => el.removeAttribute('max'));
    await demoFill(page, page.getByLabel('Quantity'), '5', 'Type qty=5 (only 2 in stock)');
    await demoClick(page, page.getByRole('button', { name: 'Add to cart' }), 'Add — expect 400');

    await expect(page.locator('#feedback .error')).toContainText('Only 2 in stock');
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-PRD-010: cumulative add exceeding stock returns server error', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Cum10'), price: 5, stock: 10, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'prd-cum-over');
    await apiSetCartItem(request, token, created.id, 8);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Quantity'), '5', 'Add 5 (cart=8 / stock=10)');
    await demoClick(page, page.getByRole('button', { name: 'Add to cart' }), 'Add — expect 400');
    await expect(page.locator('#feedback .error')).toContainText('Only 10 in stock');

    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-PRD-011: Back to shop link returns to /index.html', async ({ page, request }) => {
    const products = await apiListProducts(request);
    await page.goto(`/product.html?id=${products[0].id}`);
    await installDemoKit(page);
    await demoClick(page, page.getByRole('link', { name: /Back to shop/ }), 'Click Back to shop');
    await page.waitForURL('**/index.html');
  });

  test.fail('TC-PRD-012: [KNOWN-XSS] product description is escaped (currently fails — innerHTML in product.js:26)', async ({ page, request }) => {
    const { token } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, token, {
      name: uniqueProductName('XSS-Desc'), price: 1, stock: 1, category: 'qa',
      description: '<img src=x onerror="window.__xss=1">',
    });

    page.on('dialog', (d) => d.dismiss());
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await expect.poll(async () => await page.evaluate(() => window.__xss === 1)).toBe(false);
    await apiDeleteProduct(request, token, created.id);
  });

  test.fail('TC-PRD-013: [KNOWN-XSS] product name is escaped (currently fails — same root cause)', async ({ page, request }) => {
    const { token } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, token, {
      name: '<img src=x onerror="window.__xss=1">' + uniqueProductName('XSS'),
      price: 1, stock: 1, category: 'qa',
    });

    page.on('dialog', (d) => d.dismiss());
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await expect.poll(async () => await page.evaluate(() => window.__xss === 1)).toBe(false);
    await apiDeleteProduct(request, token, created.id);
  });

  test('TC-PRD-014: disabled Add button when stock=0 cannot trigger an add', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('NoStock'), price: 1, stock: 0, category: 'qa',
    });
    await page.goto(`/product.html?id=${created.id}`);
    await installDemoKit(page);

    await showStepBanner(page, 'Force-click disabled Add button — should be no-op');
    await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
    await page.getByRole('button', { name: 'Add to cart' }).click({ force: true }).catch(() => {});
    await expect(page.locator('#feedback')).toBeEmpty();

    await apiDeleteProduct(request, adminToken, created.id);
  });
});
