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
  apiPlaceOrder,
  apiGetCart,
  apiListProducts,
  apiGetProduct,
  loggedInAs,
  setupConfirmHandler,
  realisticShipping,
  uniqueProductName,
} from './utils/helpers.js';

test.describe('Module 9a — Admin · Products tab (/admin.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-ADP-001: logged-out visit redirects to /login.html?next=%2Fadmin.html', async ({ page }) => {
    await page.goto('/admin.html');
    await page.waitForURL(/\/login\.html\?next=%2Fadmin\.html/);
  });

  test('TC-ADP-002: non-admin user sees "Admin access required."', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'adp-nonadmin');
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/admin.html');
    await installDemoKit(page);
    await expect(page.locator('main .error')).toHaveText('Admin access required.');
  });

  test('TC-ADP-003: admin sees default Products tab with form + existing table', async ({ page, request }) => {
    const { token, user } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await expect(page.locator('#tab-products')).toBeVisible();
    await expect(page.locator('#tab-orders')).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Add new product' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Existing products' })).toBeVisible();
    await expect(page.locator('#tab-products tbody tr').first()).toBeVisible();
  });

  test('TC-ADP-004: tab switch to Orders shows orders content', async ({ page, request }) => {
    const { token, user } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Click All Orders tab');
    await expect(page.locator('#tab-orders')).toBeVisible();
    await expect(page.locator('#tab-products')).toBeHidden();
  });

  test('TC-ADP-005: create product with required fields only succeeds', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const name = uniqueProductName('Premium Coffee Mug');

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Name'), name, 'Type product name');
    await demoFill(page, page.getByLabel('Price'), '9.99', 'Type price 9.99');
    await demoClick(page, page.getByRole('button', { name: 'Create product' }), 'Submit Create');

    await expect(page.locator('#tab-products tbody').getByText(name)).toBeVisible();

    const products = await apiListProducts(request);
    const found = products.find((p) => p.name === name);
    if (found) await apiDeleteProduct(request, adminToken, found.id);
  });

  test('TC-ADP-006: create product with all fields stores them all', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const name = uniqueProductName('Lahori Tea Set');

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Name'), name, 'Type name');
    await demoFill(page, page.getByLabel('Category'), 'home', 'Set category=home');
    await demoFill(page, page.getByLabel('Price'), '12.50', 'Set price 12.50');
    await demoFill(page, page.getByLabel('Stock'), '5', 'Set stock 5');
    await demoFill(page, page.getByLabel('Image URL'), 'https://example.com/tea.png', 'Set image URL');
    await demoFill(page, page.getByLabel('Description'), 'Hand-painted ceramic tea set', 'Type description');
    await demoClick(page, page.getByRole('button', { name: 'Create product' }), 'Submit Create');

    await expect(page.locator('#tab-products tbody').getByText(name)).toBeVisible();

    const products = await apiListProducts(request);
    const created = products.find((p) => p.name === name);
    expect(created).toMatchObject({
      name, category: 'home', price: 12.5, stock: 5,
      image_url: 'https://example.com/tea.png',
      description: 'Hand-painted ceramic tea set',
    });
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ADP-007: missing required name is blocked by HTML5', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Price'), '5', 'Set price only');
    await demoClick(page, page.getByRole('button', { name: 'Create product' }), 'Submit without name');

    expect(await page.getByLabel('Name').evaluate((el) => el.checkValidity())).toBeFalsy();
  });

  test('TC-ADP-008: server validates required fields when HTML5 bypassed (direct API)', async ({ request }) => {
    const { token } = await apiAdminToken(request);
    const res = await request.post('/api/products', {
      headers: { Authorization: `Bearer ${token}` },
      data: { name: '[QA] No Price' },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/Name and price are required/);
  });

  test('TC-ADP-009: negative price is blocked by HTML5 min=0', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Name'), uniqueProductName('Negative'), 'Type name');
    await demoFill(page, page.getByLabel('Price'), '-1', 'Type price -1');
    await demoClick(page, page.getByRole('button', { name: 'Create product' }), 'Submit');

    expect(await page.getByLabel('Price').evaluate((el) => el.checkValidity())).toBeFalsy();
  });

  test('TC-ADP-010: negative stock is blocked by HTML5 min=0', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Name'), uniqueProductName('NegStock'), 'Type name');
    await demoFill(page, page.getByLabel('Price'), '5', 'Type price');
    await demoFill(page, page.getByLabel('Stock'), '-3', 'Type stock -3');
    await demoClick(page, page.getByRole('button', { name: 'Create product' }), 'Submit');

    expect(await page.getByLabel('Stock').evaluate((el) => el.checkValidity())).toBeFalsy();
  });

  test('TC-ADP-011: decimal price (step=0.01) is accepted and displayed', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const name = uniqueProductName('Decimal');
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Name'), name, 'Type name');
    await demoFill(page, page.getByLabel('Price'), '19.99', 'Type 19.99');
    await demoClick(page, page.getByRole('button', { name: 'Create product' }), 'Submit');

    const row = page.locator('#tab-products tr', { hasText: name });
    await expect(row).toContainText('$19.99');

    const products = await apiListProducts(request);
    const created = products.find((p) => p.name === name);
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ADP-012: edit product → save updates the row', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Edit'), price: 5, stock: 1, category: 'qa',
    });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    const row = page.locator(`#tab-products tr[data-id="${created.id}"]`);
    await demoClick(page, row.getByRole('button', { name: 'Edit' }), 'Click Edit on the new row');
    await expect(page.getByRole('heading', { name: `Edit product #${created.id}` })).toBeVisible();
    await demoFill(page, page.getByLabel('Price'), '99.00', 'Change price to 99');
    await demoClick(page, page.getByRole('button', { name: 'Save changes' }), 'Save');

    await expect(page.locator(`#tab-products tr[data-id="${created.id}"]`)).toContainText('$99.00');
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ADP-013: edit then Cancel returns to Add mode', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('CancelTest'), price: 5, stock: 1, category: 'qa',
    });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoClick(page,
      page.locator(`tr[data-id="${created.id}"]`).getByRole('button', { name: 'Edit' }),
      'Click Edit');
    await demoClick(page, page.getByRole('button', { name: 'Cancel' }), 'Click Cancel');
    await expect(page.getByRole('heading', { name: 'Add new product' })).toBeVisible();
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ADP-014: Delete with confirm accepted removes the row', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('DeleteMe'), price: 5, stock: 1, category: 'qa',
    });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);
    setupConfirmHandler(page, true);

    await demoClick(page,
      page.locator(`tr[data-id="${created.id}"]`).getByRole('button', { name: 'Delete' }),
      'Click Delete and accept');
    await expect(page.locator(`tr[data-id="${created.id}"]`)).toHaveCount(0);
  });

  test('TC-ADP-015: Delete with confirm dismissed keeps the row', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('KeepMe'), price: 5, stock: 1, category: 'qa',
    });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);
    setupConfirmHandler(page, false);

    await demoClick(page,
      page.locator(`tr[data-id="${created.id}"]`).getByRole('button', { name: 'Delete' }),
      'Click Delete and dismiss');
    await expect(page.locator(`tr[data-id="${created.id}"]`)).toBeVisible();
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ADP-016: editing with empty image_url and description is allowed', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('EmptyOpt'), price: 5, stock: 1, category: 'qa',
      description: 'orig', image_url: 'https://example.com/x.png',
    });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoClick(page,
      page.locator(`tr[data-id="${created.id}"]`).getByRole('button', { name: 'Edit' }),
      'Edit');
    await page.getByLabel('Image URL').fill('');
    await page.getByLabel('Description').fill('');
    await demoClick(page, page.getByRole('button', { name: 'Save changes' }), 'Save with empty optional fields');

    const updated = await apiGetProduct(request, created.id);
    expect(updated.image_url).toBe('');
    expect(updated.description).toBe('');
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-ADP-017: editing a concurrently-deleted product surfaces 404 error', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Gone'), price: 5, stock: 1, category: 'qa',
    });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoClick(page,
      page.locator(`tr[data-id="${created.id}"]`).getByRole('button', { name: 'Edit' }),
      'Open edit form');
    await apiDeleteProduct(request, adminToken, created.id);

    await demoClick(page, page.getByRole('button', { name: 'Save changes' }), 'Save and expect 404');
    await expect(page.locator('#form-feedback .error')).toContainText('Product not found');
  });

  test('TC-ADP-018: newly created product appears immediately on /index.html (newest first)', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const name = uniqueProductName('Fresh');
    await apiCreateProduct(request, adminToken, { name, price: 1, stock: 1, category: 'qa' });

    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/index.html');
    await installDemoKit(page);

    await expect(page.locator('#grid .product-card').first()).toContainText(name);
    const products = await apiListProducts(request);
    const found = products.find((p) => p.name === name);
    await apiDeleteProduct(request, adminToken, found.id);
  });

  test('TC-ADP-019: deleting a product cascades to existing cart_items', async ({ request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('CascadeTest'), price: 5, stock: 5, category: 'qa',
    });
    const { token: userToken } = await apiUserToken(request, 'adp-cascade');
    await apiSetCartItem(request, userToken, created.id, 1);

    await apiDeleteProduct(request, adminToken, created.id);
    const cart = await apiGetCart(request, userToken);
    expect(cart.items.find((i) => i.product_id === created.id)).toBeUndefined();
  });

  test('TC-ADP-020: deleting a product preserves it in historical orders (snapshot)', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('HistoryTest'), price: 3.33, stock: 5, category: 'qa',
    });
    const { token: userToken, user: userObj } = await apiUserToken(request, 'adp-hist');
    await apiSetCartItem(request, userToken, created.id, 1);
    await apiPlaceOrder(request, userToken, realisticShipping(userObj.name));
    await apiDeleteProduct(request, adminToken, created.id);

    await page.goto('/index.html');
    await loggedInAs(page, userToken, userObj);
    await page.goto('/orders.html');
    await installDemoKit(page);
    await expect(page.locator('.order-card').first()).toContainText(created.name);
  });

  test.fail('TC-ADP-021: [KNOWN-XSS] product name in admin table is escaped (currently fails — admin.js:84)', async ({ page, request }) => {
    const { token: adminToken, user } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: '<img src=x onerror="window.__xss=1">' + uniqueProductName('XSS'),
      price: 1, stock: 1, category: 'qa',
    });

    page.on('dialog', (d) => d.dismiss());
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, user);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await expect.poll(async () => await page.evaluate(() => window.__xss === 1)).toBe(false);
    await apiDeleteProduct(request, adminToken, created.id);
  });
});
