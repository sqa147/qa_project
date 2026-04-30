// @ts-check
import { test, expect } from '@playwright/test';
import {
  installDemoKit,
  setDemoTitle,
  resetSteps,
  showStepBanner,
  demoClick,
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

test.describe('Module 9b — Admin · Orders tab (/admin.html)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    logTestHeader(testInfo);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  test.afterEach(async ({}, testInfo) => {
    await attachArtifactsOnFailure(testInfo);
  });

  test('TC-ADO-001: Orders tab is lazy-loaded only on click', async ({ page, request }) => {
    const { token, user } = await apiAdminToken(request);
    let allOrdersHits = 0;
    await page.route('**/api/orders/all', (route) => {
      allOrdersHits++;
      route.continue();
    });

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/admin.html');
    await installDemoKit(page);
    expect(allOrdersHits).toBe(0);

    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Click All Orders tab');
    await expect.poll(() => allOrdersHits).toBe(1);
  });

  test('TC-ADO-002: Orders tab shows orders from all users', async ({ page, request }) => {
    const { token: tA, user: uA } = await apiUserToken(request, 'ado-a');
    const { token: tB, user: uB } = await apiUserToken(request, 'ado-b');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, tA, products[0].id, 1);
    const orderA = await apiPlaceOrder(request, tA, realisticShipping(uA.name));
    await apiSetCartItem(request, tB, products[1].id, 1);
    const orderB = await apiPlaceOrder(request, tB, realisticShipping(uB.name));

    const { token: adminToken, user: adminUser } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, adminUser);
    await page.goto('/admin.html');
    await installDemoKit(page);

    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Open Orders tab');
    await expect(page.locator('#tab-orders')).toContainText(`Order #${orderA.id}`);
    await expect(page.locator('#tab-orders')).toContainText(`Order #${orderB.id}`);
  });

  test('TC-ADO-003: each order shows buyer name + email + shipping line', async ({ page, request }) => {
    const { token: userToken, user: userObj, email } = await apiUserToken(request, 'ado-info');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, userToken, products[0].id, 1);
    const shipping = realisticShipping(userObj.name);
    const order = await apiPlaceOrder(request, userToken, shipping);

    const { token: adminToken, user: adminUser } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, adminUser);
    await page.goto('/admin.html');
    await installDemoKit(page);
    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Open Orders tab');

    const card = page.locator('.order-card', { hasText: `Order #${order.id}` });
    await expect(card).toContainText(userObj.name);
    await expect(card).toContainText(email);
    await expect(card).toContainText(shipping.shipping_address);
  });

  test('TC-ADO-004: empty state shown when no orders exist (mocked)', async ({ page, request }) => {
    const { token, user } = await apiAdminToken(request);
    await page.route('**/api/orders/all', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ orders: [] }) })
    );

    await page.goto('/index.html');
    await loggedInAs(page, token, user);
    await page.goto('/admin.html');
    await installDemoKit(page);
    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Open Orders tab');

    await expect(page.locator('#tab-orders .empty')).toContainText('No orders yet');
  });

  test('TC-ADO-005: orders sorted newest first', async ({ page, request }) => {
    const { token: userToken, user: userObj } = await apiUserToken(request, 'ado-sort');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, userToken, products[0].id, 1);
    const first = await apiPlaceOrder(request, userToken, realisticShipping(userObj.name));

    await showStepBanner(page, 'Wait so created_at differs');
    await new Promise((r) => setTimeout(r, 1100));
    await apiSetCartItem(request, userToken, products[1].id, 1);
    const second = await apiPlaceOrder(request, userToken, realisticShipping(userObj.name));

    const { token: adminToken, user: adminUser } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, adminUser);
    await page.goto('/admin.html');
    await installDemoKit(page);
    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Open Orders tab');

    // The newer order's card should appear earlier in the DOM than the older one's.
    const cards = page.locator('#tab-orders .order-card');
    const indexes = await cards.evaluateAll((nodes, ids) => {
      const out = {};
      nodes.forEach((node, i) => {
        for (const id of ids) {
          if (node.textContent.includes(`Order #${id}`)) out[id] = i;
        }
      });
      return out;
    }, [first.id, second.id]);
    expect(indexes[second.id]).toBeLessThan(indexes[first.id]);
  });

  test('TC-ADO-006: item rows show product, qty, unit price, line total', async ({ page, request }) => {
    const { token: adminToken } = await apiAdminToken(request);
    const created = await apiCreateProduct(request, adminToken, {
      name: uniqueProductName('AdminView'), price: 4.5, stock: 10, category: 'qa',
    });
    const { token: userToken, user: userObj } = await apiUserToken(request, 'ado-row');
    await apiSetCartItem(request, userToken, created.id, 3);
    const order = await apiPlaceOrder(request, userToken, realisticShipping(userObj.name));

    const { user: adminUser } = await apiAdminToken(request);
    await page.goto('/index.html');
    await loggedInAs(page, adminToken, adminUser);
    await page.goto('/admin.html');
    await installDemoKit(page);
    await demoClick(page, page.getByRole('button', { name: 'All Orders' }), 'Open Orders tab');

    const card = page.locator('.order-card', { hasText: `Order #${order.id}` });
    const cells = card.locator('tbody tr').first().locator('td');
    await expect(cells.nth(0)).toContainText(created.name);
    await expect(cells.nth(1)).toHaveText('3');
    await expect(cells.nth(2)).toHaveText('$4.50');
    await expect(cells.nth(3)).toHaveText('$13.50');

    await apiDeleteProduct(request, adminToken, created.id);
  });
});
