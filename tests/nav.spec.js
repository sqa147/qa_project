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
  apiSetCartItem,
  apiListProducts,
  loggedInAs,
} from './utils/helpers.js';

test.describe('Module 3 — Navigation Bar (shared across all pages)', () => {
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

  test('TC-NAV-001: logged-out nav shows Login + Register, hides Logout/Orders/Admin', async ({ page }) => {
    await showStepBanner(page, 'Verify nav links visible while logged out');
    const nav = page.locator('header.navbar');
    await expect(nav.getByRole('link', { name: 'Shopling' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Shop' })).toBeVisible();
    await expect(nav.getByRole('link', { name: /Cart/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Login' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Register' })).toBeVisible();

    await showStepBanner(page, 'Confirm authenticated-only links are absent');
    await expect(nav.getByRole('link', { name: 'Logout' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'My Orders' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0);
    await expect(nav.locator('.cart-count')).toHaveCount(0);
  });

  test('TC-NAV-002: regular-user nav shows My Orders + Logout + name; no Admin link', async ({ page, request }) => {
    await showStepBanner(page, 'Register a fresh user via API');
    const { token, user } = await apiUserToken(request, 'nav-user');

    await showStepBanner(page, 'Seed localStorage with auth and reload');
    await loggedInAs(page, token, user);
    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify regular-user nav contents');
    const nav = page.locator('header.navbar');
    await expect(nav.getByRole('link', { name: 'My Orders' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Logout' })).toBeVisible();
    await expect(nav.getByText(user.name)).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  });

  test('TC-NAV-003: admin nav includes blue Admin link with class admin-link', async ({ page, request }) => {
    await showStepBanner(page, 'Get admin token via API');
    const { token, user } = await apiAdminToken(request);

    await showStepBanner(page, 'Seed admin auth and reload');
    await loggedInAs(page, token, user);
    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify Admin link is present and styled');
    const adminLink = page.locator('header.navbar a.admin-link');
    await expect(adminLink).toBeVisible();
    await expect(adminLink).toHaveAttribute('href', '/admin.html');
  });

  test('TC-NAV-004: cart count badge appears when cart has items', async ({ page, request }) => {
    await showStepBanner(page, 'Register user and seed cart with qty 3');
    const { token, user } = await apiUserToken(request, 'nav-cart');
    const products = await apiListProducts(request);
    const target = products.find((p) => p.stock >= 3) || products[0];
    await apiSetCartItem(request, token, target.id, 3);

    await showStepBanner(page, 'Log in and reload home');
    await loggedInAs(page, token, user);
    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify cart-count badge text');
    const badge = page.locator('header.navbar .cart-count');
    await expect(badge).toBeVisible();
    await expect(badge).toHaveText('3');
  });

  test('TC-NAV-005: cart count badge hidden when cart is empty', async ({ page, request }) => {
    await showStepBanner(page, 'Register user with empty cart');
    const { token, user } = await apiUserToken(request, 'nav-empty');
    await loggedInAs(page, token, user);
    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Confirm no badge element rendered');
    await expect(page.locator('header.navbar .cart-count')).toHaveCount(0);
  });

  test('TC-NAV-006: cart count uses total quantity (not distinct line count)', async ({ page, request }) => {
    await showStepBanner(page, 'Seed cart: item A qty 3 + item B qty 4');
    const { token, user } = await apiUserToken(request, 'nav-total');
    const products = await apiListProducts(request);
    await apiSetCartItem(request, token, products[0].id, 3);
    await apiSetCartItem(request, token, products[1].id, 4);

    await loggedInAs(page, token, user);
    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify badge shows summed quantity 7');
    await expect(page.locator('header.navbar .cart-count')).toHaveText('7');
  });

  test('TC-NAV-007: brand link routes to /index.html from another page', async ({ page }) => {
    await showStepBanner(page, 'Navigate to /login.html first');
    await page.goto('/login.html');
    await installDemoKit(page);

    await demoClick(page, page.locator('header.navbar .brand'), 'Click Shopling brand');
    await page.waitForURL('**/index.html');
    expect(page.url()).toContain('/index.html');
  });

  test('TC-NAV-008: logout clears localStorage and redirects to /index.html', async ({ page, request }) => {
    await showStepBanner(page, 'Register user and visit My Orders');
    const { token, user } = await apiUserToken(request, 'nav-logout');
    await loggedInAs(page, token, user);
    await page.goto('/orders.html');
    await installDemoKit(page);

    await demoClick(page, page.getByRole('link', { name: 'Logout' }), 'Click Logout');
    await page.waitForURL('**/index.html');

    await showStepBanner(page, 'Verify localStorage is cleared and login link appears');
    const stored = await page.evaluate(() => ({
      token: localStorage.getItem('shop_token'),
      user: localStorage.getItem('shop_user'),
    }));
    expect(stored).toEqual({ token: null, user: null });
    await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
  });

  test('TC-NAV-009: stale/invalid token does not crash navbar (cart fetch silently fails)', async ({ page }) => {
    await showStepBanner(page, 'Seed localStorage with bogus JWT');
    await page.goto('/index.html');
    await page.evaluate(() => {
      localStorage.setItem('shop_token', 'totally.bogus.token');
      localStorage.setItem('shop_user', JSON.stringify({ id: 99999, name: 'Ali Khan', role: 'user' }));
    });
    await page.goto('/index.html');
    await installDemoKit(page);

    await showStepBanner(page, 'Verify navbar still renders without badge');
    await expect(page.locator('header.navbar')).toBeVisible();
    await expect(page.locator('header.navbar .cart-count')).toHaveCount(0);
  });

  test('TC-NAV-010: navbar renders on every public page', async ({ page }) => {
    const pages = [
      '/index.html', '/login.html', '/register.html',
      '/cart.html', '/checkout.html', '/orders.html',
      '/admin.html', '/product.html?id=1',
    ];
    for (const path of pages) {
      await showStepBanner(page, `Visit ${path}`);
      await page.goto(path);
      await page.waitForLoadState('domcontentloaded');
      await expect(page.locator('header.navbar')).toBeVisible({ timeout: 5_000 });
    }
  });
});
