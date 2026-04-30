// @ts-check
import { test, expect } from '@playwright/test';
import {
  readAuth,
  uniqueEmail,
  installDemoKit,
  setDemoTitle,
  resetSteps,
  demoClick,
  demoFill,
  demoPress,
} from './utils/helpers.js';

test.describe('Signup page (demo)', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    // Navigate first, THEN inject the demo overlay (banner / cursor / styles).
    // Doing it post-goto guarantees document.body exists.
    await page.goto('/register.html');
    await installDemoKit(page);
    await page.mouse.move(20, 80);
    resetSteps();
    await setDemoTitle(page, testInfo.title);
  });

  // ──────────────────────────────────────────────────────────
  // UI rendering
  // ──────────────────────────────────────────────────────────

  test('TC-REG-001: page renders all expected UI elements', async ({ page }) => {
    await expect(page).toHaveTitle(/Register.*Shopling/);
    await expect(page.getByRole('heading', { name: 'Create account' })).toBeVisible();
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Register' })).toBeEnabled();
    await expect(
      page.locator('main').getByRole('link', { name: 'Log in' })
    ).toHaveAttribute('href', '/login.html');
    await expect(page.locator('#feedback')).toBeEmpty();
  });

  // ──────────────────────────────────────────────────────────
  // HTML5 validations
  // ──────────────────────────────────────────────────────────

  test('TC-REG-002: empty submit is blocked by HTML5 required', async ({ page }) => {
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register with all fields empty');

    await expect(page).toHaveURL(/\/register\.html$/);
    expect(
      await page.getByLabel('Name').evaluate((el) => el.checkValidity())
    ).toBeFalsy();
  });

  test('TC-REG-003: invalid email format blocked by HTML5 type=email', async ({ page }) => {
    await demoFill(page, page.getByLabel('Name'), 'Test User', 'Type a valid name');
    await demoFill(page, page.getByLabel('Email'), 'bad-email', 'Type a malformed email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register');

    await expect(page).toHaveURL(/\/register\.html$/);
    expect(
      await page.getByLabel('Email').evaluate((el) => el.checkValidity())
    ).toBeFalsy();
  });

  test('TC-REG-004: short password is blocked by HTML5 minlength=6', async ({ page }) => {
    await demoFill(page, page.getByLabel('Name'), 'Test User', 'Type a valid name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('short'), 'Type a unique valid email');
    await demoFill(page, page.getByLabel('Password'), 'abc', 'Type a 3-char password (too short)');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register');

    await expect(page).toHaveURL(/\/register\.html$/);
    expect(
      await page.getByLabel('Password').evaluate((el) => el.checkValidity())
    ).toBeFalsy();
  });

  // ──────────────────────────────────────────────────────────
  // Server-side validations (HTML5 bypassed)
  // ──────────────────────────────────────────────────────────

  test('TC-REG-005: server enforces password length when HTML5 is bypassed', async ({ page }) => {
    // Strip the HTML5 minlength so the form will submit a too-short password.
    await page.getByLabel('Password').evaluate((el) => el.removeAttribute('minlength'));

    await demoFill(page, page.getByLabel('Name'), 'Bypass User', 'Type a valid name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('bypass'), 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'abc', 'Type 3-char password (HTML5 bypassed)');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register and expect server 400');

    await expect(page.locator('#feedback')).toContainText(
      'Password must be at least 6 characters'
    );
    await expect(page).toHaveURL(/\/register\.html$/);
    expect((await readAuth(page)).token).toBeNull();
  });

  test('TC-REG-006: whitespace-only name is rejected by server after trim', async ({ page }) => {
    await demoFill(page, page.getByLabel('Name'), '     ', 'Type whitespace-only name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('ws'), 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register and expect 400');

    await expect(page.locator('#feedback')).toContainText(
      'Name, email, and password are required'
    );
    await expect(page).toHaveURL(/\/register\.html$/);
  });

  test('TC-REG-007: server rejects all-empty fields when HTML5 is bypassed', async ({ page }) => {
    // Remove every required attribute so the browser actually submits empty values.
    await page.getByLabel('Name').evaluate((el) => el.removeAttribute('required'));
    await page.getByLabel('Email').evaluate((el) => el.removeAttribute('required'));
    await page.getByLabel('Password').evaluate((el) => el.removeAttribute('required'));

    await demoClick(
      page,
      page.getByRole('button', { name: 'Register' }),
      'Click Register with all fields empty (HTML5 bypassed)'
    );

    await expect(page.locator('#feedback')).toContainText(
      'Name, email, and password are required'
    );
    await expect(page).toHaveURL(/\/register\.html$/);
  });

  // ──────────────────────────────────────────────────────────
  // Positive functional flows
  // ──────────────────────────────────────────────────────────

  test('TC-REG-008: successful registration logs user in and redirects to /index.html', async ({ page }) => {
    const email = uniqueEmail('happy');

    await demoFill(page, page.getByLabel('Name'), 'New Shopper', 'Type the new shopper name');
    await demoFill(page, page.getByLabel('Email'), email, 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'hunter2-strong', 'Type a strong password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register and submit');

    await page.waitForURL('**/index.html');
    const auth = await readAuth(page);
    expect(auth.token).toBeTruthy();
    expect(auth.user).toMatchObject({ email, role: 'user', name: 'New Shopper' });
    await expect(page.getByRole('link', { name: 'My Orders' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Logout' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
  });

  test('TC-REG-009: ?next= overrides default redirect target after registration', async ({ page }) => {
    await page.goto('/register.html?next=%2Fcart.html');
    // Re-inject demo overlay on the new URL.
    await installDemoKit(page);

    await demoFill(page, page.getByLabel('Name'), 'Next User', 'Type a name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('next'), 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register and expect /cart.html');

    await page.waitForURL('**/cart.html');
  });

  test('TC-REG-010: form submits via Enter key from password field', async ({ page }) => {
    await demoFill(page, page.getByLabel('Name'), 'Enter User', 'Type a name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('enter'), 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoPress(page, page.getByLabel('Password'), 'Enter', 'Press Enter on password field');

    await page.waitForURL('**/index.html');
  });

  // ──────────────────────────────────────────────────────────
  // Edge cases
  // ──────────────────────────────────────────────────────────

  test('TC-REG-011: leading/trailing whitespace on email is trimmed', async ({ page }) => {
    const email = uniqueEmail('trim');

    await demoFill(page, page.getByLabel('Name'), 'Trim Test', 'Type a name');
    await demoFill(page, page.getByLabel('Email'), `  ${email}  `, 'Type email with surrounding spaces');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register');

    await page.waitForURL('**/index.html');
    expect((await readAuth(page)).user.email).toBe(email);
  });

  test('TC-REG-012: boundary - password of exactly 6 characters is accepted', async ({ page }) => {
    await demoFill(page, page.getByLabel('Name'), 'Boundary User', 'Type a name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('boundary'), 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type 6-char password (minimum allowed)');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register');

    await page.waitForURL('**/index.html');
    expect((await readAuth(page)).token).toBeTruthy();
  });

  // ──────────────────────────────────────────────────────────
  // Negative auth flows
  // ──────────────────────────────────────────────────────────

  test('TC-REG-013: duplicate email returns 409 surfaced as UI error', async ({ page, request }) => {
    const email = uniqueEmail('dup');

    // Pre-create an account with this email via the API so the UI submission collides.
    const pre = await request.post('/api/auth/register', {
      data: { name: 'First User', email, password: 'abcdef' },
    });
    expect(pre.ok()).toBeTruthy();

    await demoFill(page, page.getByLabel('Name'), 'Second User', 'Type a different name');
    await demoFill(page, page.getByLabel('Email'), email, 'Type the already-registered email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register and expect 409');

    await expect(page.locator('#feedback')).toContainText('Email already registered');
    await expect(page).toHaveURL(/\/register\.html$/);
    expect((await readAuth(page)).token).toBeNull();
  });

  test('TC-REG-014: body Log in link navigates to /login.html', async ({ page }) => {
    // Scope to <main> to avoid the duplicate Log in link in the navbar.
    const loginLink = page.locator('main').getByRole('link', { name: 'Log in' });
    await demoClick(page, loginLink, 'Click "Log in" link in body');

    await page.waitForURL('**/login.html');
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('TC-REG-015: network failure on register surfaces a UI error', async ({ page }) => {
    // Simulate the API being down by aborting the register call.
    await page.route('**/api/auth/register', (route) => route.abort('failed'));

    await demoFill(page, page.getByLabel('Name'), 'Net Fail', 'Type a name');
    await demoFill(page, page.getByLabel('Email'), uniqueEmail('netfail'), 'Type a unique email');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register; network is down');

    await expect(page.locator('#feedback p.error')).toBeVisible();
    await expect(page.locator('#feedback p.error')).not.toBeEmpty();
    await expect(page).toHaveURL(/\/register\.html/);
    expect((await readAuth(page)).token).toBeNull();
  });

  test('TC-REG-016: email uniqueness is case-sensitive (documents current SQLite BINARY-collation behaviour)', async ({ page, request }) => {
    // Two emails differing only in the first letter's case. With SQLite's
    // default BINARY collation on `users.email` (db/database.js:13), these
    // are distinct values and BOTH registrations should succeed.
    const stem = uniqueEmail('case');
    const upperEmail = stem.replace(/^[a-z]/, (c) => c.toUpperCase());
    const lowerEmail = upperEmail.toLowerCase();

    // ── Setup: register the uppercase variant via API so we don't burn the
    // 60s test budget on a UI flow that isn't the assertion under test.
    // The interesting bit is whether the SECOND (lowercase) registration
    // is allowed by the server — that's what we exercise via UI below.
    const setup = await request.post('/api/auth/register', {
      data: { name: 'Mixed Case', email: upperEmail, password: 'abcdef' },
    });
    expect(setup.status(),
      `Precondition: API registration of "${upperEmail}" should return 201 but got ${setup.status()}`
    ).toBe(201);

    // ── UI: try to register the same email all-lowercase. Watch the API
    // response BEFORE clicking so we don't race the request, then assert
    // the status explicitly. This way:
    //   201 → behaviour is case-sensitive (test passes; nav follows).
    //   409 → server treats both casings as duplicates → fail with a
    //         diagnostic that pinpoints the root cause instead of hanging
    //         on `waitForURL` until the test timeout fires.
    const responsePromise = page.waitForResponse(
      (res) => res.url().endsWith('/api/auth/register') && res.request().method() === 'POST'
    );

    await demoFill(page, page.getByLabel('Name'), 'All Lower', 'Type a name');
    await demoFill(page, page.getByLabel('Email'), lowerEmail, 'Type same email all-lowercase');
    await demoFill(page, page.getByLabel('Password'), 'abcdef', 'Type a valid password');
    await demoClick(page, page.getByRole('button', { name: 'Register' }), 'Click Register (lowercase email)');

    const res = await responsePromise;
    if (res.status() === 409) {
      const body = await res.json().catch(() => ({}));
      throw new Error(
        `Second registration was rejected as duplicate (HTTP 409 — ${body.error || 'no body'}).\n` +
        `  upper: "${upperEmail}"\n  lower: "${lowerEmail}"\n` +
        `These are byte-different strings, so SQLite with default BINARY collation should treat them as distinct.\n` +
        `Likely root causes:\n` +
        `  1. The users.email column was migrated to COLLATE NOCASE.\n` +
        `  2. routes/auth.js POST /register now lowercases the email before lookup/insert.\n` +
        `If either is intentional, update this test (and TC-REG-010 / TC-LGN-009) to match the new contract.`
      );
    }
    expect(res.status()).toBe(201);

    await page.waitForURL('**/index.html');
    expect((await readAuth(page)).user.email).toBe(lowerEmail);
  });
});
