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
  apiUpdateProduct,
  apiDeleteProduct,
  apiSetCartItem,
  apiGetCart,
  apiGetProduct,
  apiListProducts,
  loggedInAs,
  realisticShipping,
  VALID_DEMO_PAYMENT,
  uniqueProductName,
} from './utils/helpers.js';

async function fillCheckoutForm(page, shipping, payment = VALID_DEMO_PAYMENT) {
  await demoFill(page, page.getByLabel('Full name'), shipping.shipping_name, 'Type full name');
  await demoFill(page, page.getByLabel('Address'), shipping.shipping_address, 'Type address');
  await demoFill(page, page.getByLabel('City'), shipping.shipping_city, 'Type city');
  await demoFill(page, page.getByLabel(/ZIP/), shipping.shipping_zip, 'Type ZIP');
  await demoFill(page, page.getByLabel('Card number'), payment.card, 'Type card number');
  await demoFill(page, page.getByLabel('Expiry'), payment.exp, 'Type expiry');
  await demoFill(page, page.getByLabel('CVC'), payment.cvc, 'Type CVC');
}

test.describe('Module 7 — Checkout (/checkout.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-CHK-001: unauthenticated visit redirects to /login.html?next=%2Fcheckout.html', async ({ page }) => {
    await page.goto('/checkout.html');
    await page.waitForURL(/\/login\.html\?next=%2Fcheckout\.html/);
  });

  test('TC-CHK-002: empty cart shows "Cart is empty" message', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-empty');
    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await expect(page.locator('#content')).toContainText('Cart is empty');
  });

  test('TC-CHK-003: form renders all fields and pre-fills name from Auth.user.name', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-form');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify pre-fill and field presence');
    await expect(page.getByLabel('Full name')).toHaveValue(user.name);
    await expect(page.getByLabel('Address')).toHaveValue('');
    await expect(page.getByLabel('City')).toHaveValue('');
    await expect(page.getByLabel(/ZIP/)).toHaveValue('');
    await expect(page.getByLabel('Card number')).toHaveValue('');
    await expect(page.getByLabel('Expiry')).toHaveValue('');
    await expect(page.getByLabel('CVC')).toHaveValue('');
    await expect(page.getByText('No real payment is processed')).toBeVisible();
  });

  test('TC-CHK-004: order summary lists each cart item with line totals', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-sum');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 2);
    await apiSetCartItem(request, token, products[1].id, 1);
    const expected = (products[0].price * 2 + products[1].price * 1).toFixed(2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);

    await expect(page.locator('.summary')).toContainText(products[0].name);
    await expect(page.locator('.summary')).toContainText(products[1].name);
    await expect(page.locator('.summary .total')).toContainText(`$${expected}`);
  });

  test('TC-CHK-005: empty required field is blocked by HTML5', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-req');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);

    await page.getByLabel('Full name').fill('');
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Submit with empty name');
    await expect(page).toHaveURL(/\/checkout\.html$/);
    expect(await page.getByLabel('Full name').evaluate((el) => el.checkValidity())).toBeFalsy();
  });

  test('TC-CHK-006: successful order redirects to /orders.html?placed=<id>', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-ok');
    const products = await apiListProducts(request);
    const target = products.find((p) => p.stock >= 1);
    await apiSetCartItem(request, token, target.id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);

    const shipping = realisticShipping(user.name);
    await fillCheckoutForm(page, shipping);
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Click Place order');

    await page.waitForURL(/\/orders\.html\?placed=\d+/);
    await expect(page.locator('.success').first()).toContainText('placed successfully');
  });

  test('TC-CHK-007: Place button disables during submission', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-disable');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await fillCheckoutForm(page, realisticShipping(user.name));

    await page.route('**/api/orders', async (route) => {
      await new Promise((r) => setTimeout(r, 500));
      route.continue();
    });
    const placeBtn = page.getByRole('button', { name: 'Place order' });
    await placeBtn.click();
    await expect(placeBtn).toBeDisabled();
  });

  test('TC-CHK-008: server-side missing shipping field returns 400 (direct API)', async ({ request }) => {
    const { token } = await apiUserToken(request, 'chk-api');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    const res = await request.post('/api/orders', {
      headers: { Authorization: `Bearer ${token}` },
      data: { ...realisticShipping('Ali Khan'), shipping_zip: '' },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(/Shipping details are required/);
  });

  test('TC-CHK-009: stock conflict during checkout shows error and re-enables Place', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Race-stock'), price: 5, stock: 3, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'chk-race');
    await apiSetCartItem(request, token, created.id, 3);
    await apiUpdateProduct(request, adminToken, created.id, { stock: 1 });

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await fillCheckoutForm(page, realisticShipping(user.name));
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Submit — expect stock conflict');

    await expect(page.locator('#feedback .error')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Place order' })).toBeEnabled();
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-CHK-010: payment fields (card/exp/cvc) are NOT sent to the server', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-pay');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await fillCheckoutForm(page, realisticShipping(user.name));

    let body = null;
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().endsWith('/api/orders')) {
        body = req.postData();
      }
    });
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Submit and inspect request body');
    await page.waitForURL(/\/orders\.html\?placed=/);

    expect(body).toBeTruthy();
    const json = JSON.parse(body);
    for (const k of ['card', 'exp', 'cvc']) {
      expect(json).not.toHaveProperty(k);
    }
    expect(json).toHaveProperty('shipping_name');
    expect(json).toHaveProperty('shipping_address');
  });

  test('TC-CHK-011: stock decremented after successful order', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Decrement'), price: 5, stock: 10, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'chk-dec');
    await apiSetCartItem(request, token, created.id, 3);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await fillCheckoutForm(page, realisticShipping(user.name));
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Submit order');
    await page.waitForURL(/\/orders\.html\?placed=/);

    const after = await apiGetProduct(request, created.id);
    expect(after.stock).toBe(7);
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-CHK-012: cart is cleared after successful order', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-clear');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await fillCheckoutForm(page, realisticShipping(user.name));
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Submit order');
    await page.waitForURL(/\/orders\.html\?placed=/);

    const cart = await apiGetCart(request, token);
    expect(cart.items).toEqual([]);
  });

  test('TC-CHK-013: order total uses snapshotted unit price (not later admin updates)', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('Snapshot'), price: 10.00, stock: 5, category: 'qa',
    });
    const { token, user } = await apiUserToken(request, 'chk-snap');
    await apiSetCartItem(request, token, created.id, 2);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);
    await fillCheckoutForm(page, realisticShipping(user.name));
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Place order at $10');
    await page.waitForURL(/\/orders\.html\?placed=/);

    await apiUpdateProduct(request, adminToken, created.id, { price: 20.00 });
    await page.reload();
    await installDemoKit(page);
    await expect(page.locator('.order-card').first()).toContainText('Total: $20.00');

    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-CHK-014: concurrent overselling prevented (stock=1, two contexts)', async ({ browser, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('OverSell'), price: 5, stock: 1, category: 'qa',
    });
    const { token: tA, user: uA } = await apiUserToken(request, 'race-a');
    const { token: tB, user: uB } = await apiUserToken(request, 'race-b');
    await apiSetCartItem(request, tA, created.id, 1);
    await apiSetCartItem(request, tB, created.id, 1);

    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    for (const [p, t, u] of [[pageA, tA, uA], [pageB, tB, uB]]) {
      await p.goto('/index.html');
      await loggedInAs(p, t, u);
      await p.goto('/checkout.html');
      await installDemoKit(p);
      await fillCheckoutForm(p, realisticShipping(u.name));
    }

    await Promise.all([
      pageA.getByRole('button', { name: 'Place order' }).click()
        .then(() => pageA.waitForURL(/orders\.html\?placed=|checkout\.html/, { timeout: 10_000 })),
      pageB.getByRole('button', { name: 'Place order' }).click()
        .then(() => pageB.waitForURL(/orders\.html\?placed=|checkout\.html/, { timeout: 10_000 })),
    ]);

    const winners = [pageA, pageB].filter((p) => /orders\.html\?placed=/.test(p.url()));
    expect(winners).toHaveLength(1);

    await ctxA.close();
    await ctxB.close();
    await apiDeleteProduct(request, adminToken, created.id);
  });

  test('TC-CHK-015: whitespace-only shipping field is rejected by server after trim', async ({ page, request }) => {
    const { token, user } = await apiUserToken(request, 'chk-ws');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 1);

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/checkout.html');
    await installDemoKit(page);

    const shipping = { ...realisticShipping(user.name), shipping_name: '   ' };
    await fillCheckoutForm(page, shipping);
    await demoClick(page, page.getByRole('button', { name: 'Place order' }), 'Submit with whitespace-only name');

    await expect(page.locator('#feedback .error')).toContainText('Shipping details are required');
    await expect(page.getByRole('button', { name: 'Place order' })).toBeEnabled();
  });
});
