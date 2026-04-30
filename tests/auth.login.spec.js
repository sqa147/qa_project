// @ts-check
import { test, expect } from '@playwright/test';
import {
  readAuth,
  uniqueEmail,
  installVisualKit,
  setTestTitle,
  highlightAndClick,
  highlightAndFill,
  highlightAndPress,
} from './utils/helpers.js';

const ADMIN_EMAIL = 'admin@shop.local';
const ADMIN_PASSWORD = 'admin123';

let userEmail;
const userPassword = 'pass-word-123';

test.beforeAll(async ({ request }) => {
  userEmail = uniqueEmail('qa-login');
  const res = await request.post('/api/auth/register', {
    data: { name: 'QA Login User', email: userEmail, password: userPassword },
  });
  expect(res.ok(), 'pre-test user registration should succeed').toBeTruthy();
});

test.describe('Login page', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    // Navigate first, THEN inject the demo overlay so document.body exists.
    await page.goto('/login.html');
    await installVisualKit(page);
    await page.mouse.move(20, 80);
    await setTestTitle(page, testInfo.title);
  });

  test('TC-LOGIN-001: page renders all expected UI elements', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-001: page renders all expected UI elements');

    await expect(page).toHaveTitle(/Login.*Shopling/);
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in' })).toBeEnabled();
    await expect(
      page.locator('main').getByRole('link', { name: 'Register' })
    ).toHaveAttribute('href', '/register.html');
    await expect(page.getByText('admin@shop.local')).toBeVisible();
    await expect(page.locator('#feedback')).toBeEmpty();
  });

  test('TC-LOGIN-002: empty submit is blocked by HTML5 required', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-002: empty submit is blocked by HTML5 required');

    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await expect(page).toHaveURL(/\/login\.html$/);
    expect(
      await page.getByLabel('Email').evaluate((el) => el.checkValidity())
    ).toBeFalsy();
  });

  test('TC-LOGIN-003: invalid email format blocked by HTML5 validation', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-003: invalid email format blocked by HTML5 validation');

    await highlightAndFill(page, page.getByLabel('Email'), 'not-an-email', 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), 'whatever', 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await expect(page).toHaveURL(/\/login\.html$/);
    expect(
      await page.getByLabel('Email').evaluate((el) => el.checkValidity())
    ).toBeFalsy();
  });

  test('TC-LOGIN-004: nonexistent email shows generic invalid-credentials error', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-004: nonexistent email shows generic invalid-credentials error');

    await highlightAndFill(page, page.getByLabel('Email'), uniqueEmail('ghost'), 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), 'whatever123', 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await expect(page.locator('#feedback')).toContainText('Invalid email or password');
    await expect(page).toHaveURL(/\/login\.html$/);
  });

  test('TC-LOGIN-005: wrong password shows generic invalid-credentials error', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-005: wrong password shows generic invalid-credentials error');

    await highlightAndFill(page, page.getByLabel('Email'), userEmail, 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), 'definitely-wrong', 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await expect(page.locator('#feedback')).toContainText('Invalid email or password');
    expect(await readAuth(page)).toEqual({ token: null, user: null });
  });

  test('TC-LOGIN-006: valid user login redirects to /index.html and persists auth', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-006: valid user login redirects to /index.html and persists auth');

    await highlightAndFill(page, page.getByLabel('Email'), userEmail, 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), userPassword, 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await page.waitForURL('**/index.html');
    const auth = await readAuth(page);
    expect(auth.token).toBeTruthy();
    expect(auth.user).toMatchObject({ email: userEmail, role: 'user' });
    await expect(page.getByRole('link', { name: 'My Orders' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  });

  test('TC-LOGIN-007: valid admin login redirects to /admin.html', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-007: valid admin login redirects to /admin.html');

    await highlightAndFill(page, page.getByLabel('Email'), ADMIN_EMAIL, 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), ADMIN_PASSWORD, 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await page.waitForURL('**/admin.html');
    const auth = await readAuth(page);
    expect(auth.user.role).toBe('admin');
    await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  });

  test('TC-LOGIN-008: ?next= overrides default redirect target', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-008: ?next= overrides default redirect target');

    await page.goto('/login.html?next=%2Fcart.html');
    await installVisualKit(page);
    await highlightAndFill(page, page.getByLabel('Email'), userEmail, 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), userPassword, 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await page.waitForURL('**/cart.html');
  });

  test('TC-LOGIN-009: leading/trailing whitespace on email is trimmed', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-009: leading/trailing whitespace on email is trimmed');

    await highlightAndFill(page, page.getByLabel('Email'), `   ${userEmail}   `, 'Email (with spaces)');
    await highlightAndFill(page, page.getByLabel('Password'), userPassword, 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await page.waitForURL('**/index.html');
  });

  test('TC-LOGIN-010: password is case-sensitive', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-010: password is case-sensitive');

    await highlightAndFill(page, page.getByLabel('Email'), ADMIN_EMAIL, 'Email');
    await highlightAndFill(
      page,
      page.getByLabel('Password'),
      ADMIN_PASSWORD.toUpperCase(),
      'Password (uppercase)'
    );
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await expect(page.locator('#feedback')).toContainText('Invalid email or password');
  });

  test('TC-LOGIN-011: form submits via Enter key', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-011: form submits via Enter key');

    await highlightAndFill(page, page.getByLabel('Email'), userEmail, 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), userPassword, 'Password');
    await highlightAndPress(page, page.getByLabel('Password'), 'Enter', 'Password');

    await page.waitForURL('**/index.html');
  });

  test('TC-LOGIN-012: Register link navigates to /register.html', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-012: Register link navigates to /register.html');

    const registerLink = page.locator('main').getByRole('link', { name: 'Register' });
    await highlightAndClick(page, registerLink, 'Register link');

    await page.waitForURL('**/register.html');
    await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
  });

  test('TC-LOGIN-013: feedback area starts empty before any submission', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-013: feedback area starts empty before any submission');

    await expect(page.locator('#feedback')).toBeEmpty();
  });

  test('TC-LOGIN-014: network failure on login surfaces a UI error', async ({ page }) => {
    await setTestTitle(page, 'TC-LOGIN-014: network failure on login surfaces a UI error');

    await page.route('**/api/auth/login', (route) => route.abort('failed'));
    await highlightAndFill(page, page.getByLabel('Email'), userEmail, 'Email');
    await highlightAndFill(page, page.getByLabel('Password'), userPassword, 'Password');
    await highlightAndClick(page, page.getByRole('button', { name: 'Log in' }), 'Log in button');

    await expect(page.locator('#feedback p.error')).toBeVisible();
    await expect(page.locator('#feedback p.error')).not.toBeEmpty();
    await expect(page).toHaveURL(/\/login\.html/);
    expect((await readAuth(page)).token).toBeNull();
  });
});
