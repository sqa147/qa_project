// @ts-check

const TOKEN_KEY = 'shop_token';
const USER_KEY = 'shop_user';

// ─────────────────────────────────────────────────────────────
// Auth / data helpers
// ─────────────────────────────────────────────────────────────

export function uniqueEmail(prefix = 'qa') {
  const stamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}+${stamp}_${rand}@example.com`;
}

export async function readAuth(page) {
  return page.evaluate(
    ({ tokenKey, userKey }) => ({
      token: localStorage.getItem(tokenKey),
      user: JSON.parse(localStorage.getItem(userKey) || 'null'),
    }),
    { tokenKey: TOKEN_KEY, userKey: USER_KEY }
  );
}

export async function fillLoginForm(page, email, password) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
}

export async function fillRegisterForm(page, { name, email, password }) {
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
}

// ─────────────────────────────────────────────────────────────
// DEMO KIT (used by login + signup specs)
//
// Bottom step banner + arrow cursor + thick border on active
// element + big click ripple. Injected via page.evaluate AFTER
// each navigation so we can guarantee `document.body` exists.
//
// Disable with `DEMO=0 npx playwright test`.
// ─────────────────────────────────────────────────────────────

const DEMO = process.env.DEMO !== '0';
const ACCENT = '#00e5ff';
let _stepCounter = 0;

export function resetSteps() {
  _stepCounter = 0;
}

/**
 * Inject the demo overlay into the current page.
 * MUST be called AFTER `page.goto(...)`. Safe to call again on
 * subsequent navigations within a test — it's idempotent.
 */
export async function installDemoKit(page) {
  if (!DEMO) return;

  // Make sure the page body actually exists. `page.goto` resolves on
  // 'load' by default, but we belt-and-brace here.
  await page.waitForLoadState('domcontentloaded').catch(() => {});

  await page.evaluate(({ accent }) => {
    // Already installed? Nothing to do.
    if (document.getElementById('__pw_demo_banner__')) return;

    function rgba(h, a) {
      const v = h.replace('#', '');
      const r = parseInt(v.substring(0, 2), 16);
      const g = parseInt(v.substring(2, 4), 16);
      const b = parseInt(v.substring(4, 6), 16);
      return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
    }

    // ── Styles ─────────────────────────────────────────────
    const style = document.createElement('style');
    style.id = '__pw_demo_styles__';
    style.textContent = `
      @keyframes pw-demo-ripple {
        from { transform: translate(-50%,-50%) scale(0.2); opacity: 0.85; }
        to   { transform: translate(-50%,-50%) scale(4);   opacity: 0;   }
      }
      .__pw-demo-ripple {
        position: fixed !important;
        width: 90px !important; height: 90px !important;
        border-radius: 50% !important;
        background: ${rgba(accent, 0.30)} !important;
        border: 4px solid ${accent} !important;
        pointer-events: none !important;
        z-index: 2147483646 !important;
        animation: pw-demo-ripple 850ms ease-out forwards !important;
      }
      .__pw-demo-active {
        outline: 4px solid ${accent} !important;
        outline-offset: 4px !important;
        box-shadow: 0 0 0 8px ${rgba(accent, 0.25)},
                    0 0 32px ${rgba(accent, 0.95)} !important;
        transition: outline 160ms ease, box-shadow 160ms ease !important;
        position: relative !important;
        z-index: 9998 !important;
      }
      #__pw_demo_cursor__ {
        position: fixed !important;
        top: 30px; left: 30px;
        width: 24px !important;
        height: 24px !important;
        border-radius: 50% !important;
        background: ${rgba(accent, 0.35)} !important;
        border: 2.5px solid ${accent} !important;
        box-shadow:
          0 0 18px ${rgba(accent, 0.95)},
          0 0 6px rgba(0,0,0,0.4),
          inset 0 0 10px ${rgba(accent, 0.55)} !important;
        pointer-events: none !important;
        z-index: 2147483647 !important;
        transform: translate(-50%, -50%);
        transition: left 90ms linear, top 90ms linear !important;
      }
      #__pw_demo_cursor__::after {
        content: '' !important;
        position: absolute !important;
        top: 50% !important;
        left: 50% !important;
        width: 6px !important;
        height: 6px !important;
        border-radius: 50% !important;
        background: #fff !important;
        transform: translate(-50%, -50%) !important;
        box-shadow: 0 0 4px rgba(255,255,255,0.85) !important;
      }
      #__pw_demo_banner__ {
        position: fixed !important;
        bottom: 0 !important; left: 0 !important; right: 0 !important;
        height: 64px !important;
        background: linear-gradient(180deg, rgba(15,23,42,0.97) 0%, rgba(2,6,23,1) 100%) !important;
        color: #fff !important;
        border-top: 4px solid ${accent} !important;
        z-index: 2147483645 !important;
        pointer-events: none !important;
        display: flex !important;
        align-items: center !important;
        padding: 0 22px !important;
        gap: 18px !important;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif !important;
        box-shadow: 0 -10px 28px rgba(0,0,0,0.45) !important;
      }
      #__pw_demo_step__ {
        background: ${accent} !important;
        color: #0f172a !important;
        font-weight: 800 !important;
        font-size: 18px !important;
        line-height: 1 !important;
        padding: 10px 16px !important;
        border-radius: 8px !important;
        letter-spacing: 0.5px !important;
        flex: 0 0 auto !important;
        min-width: 56px !important;
        text-align: center !important;
        box-shadow: 0 0 18px ${rgba(accent, 0.6)} !important;
      }
      #__pw_demo_text__ {
        flex: 1 1 auto !important;
        font-size: 16px !important;
        font-weight: 600 !important;
        color: #f8fafc !important;
        text-shadow: 0 1px 2px rgba(0,0,0,0.6) !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      #__pw_demo_title__ {
        flex: 0 0 auto !important;
        color: ${accent} !important;
        font-size: 13px !important;
        font-weight: 600 !important;
        opacity: 0.9 !important;
        letter-spacing: 0.4px !important;
        max-width: 38% !important;
        white-space: nowrap !important;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
      }
      /* Push body content above the bottom banner */
      body { padding-bottom: 80px !important; }
    `;
    document.head.appendChild(style);

    // ── DOM ────────────────────────────────────────────────
    const cursor = document.createElement('div');
    cursor.id = '__pw_demo_cursor__';
    document.body.appendChild(cursor);

    const banner = document.createElement('div');
    banner.id = '__pw_demo_banner__';
    banner.innerHTML =
      '<span id="__pw_demo_step__">—</span>' +
      '<span id="__pw_demo_text__">Ready</span>' +
      '<span id="__pw_demo_title__"></span>';
    document.body.appendChild(banner);

    // ── Cursor tracking ────────────────────────────────────
    window.addEventListener('mousemove', (e) => {
      const c = document.getElementById('__pw_demo_cursor__');
      if (!c) return;
      c.style.left = e.clientX + 'px';
      c.style.top = e.clientY + 'px';
    });

    console.log('[demo-kit] installed on', location.pathname);
  }, { accent: ACCENT });
}

/** Set the test name shown on the right side of the bottom banner. */
export async function setDemoTitle(page, title) {
  if (!DEMO) return;
  try {
    await page.evaluate((t) => {
      const el = document.getElementById('__pw_demo_title__');
      if (el) el.textContent = t;
    }, title);
  } catch {}
}

/** Update the [N] step badge + description. */
export async function showStepBanner(page, text) {
  _stepCounter += 1;
  console.log(`  [${_stepCounter}] ${text}`);
  if (!DEMO) return;
  try {
    await page.evaluate(({ n, t }) => {
      const num = document.getElementById('__pw_demo_step__');
      const txt = document.getElementById('__pw_demo_text__');
      if (num) num.textContent = String(n);
      if (txt) txt.textContent = t;
    }, { n: _stepCounter, t: text });
  } catch {}
}

// ── Internal demo-kit primitives ──────────────────────────────

async function moveCursorToElement(page, locator) {
  const box = await locator.boundingBox();
  if (!box) return null;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y, { steps: 30 });
  return { x, y, box };
}

export async function highlightElement(locator) {
  if (!DEMO) return;
  await locator.evaluate((el) => el.classList.add('__pw-demo-active'));
}

async function unhighlightElement(locator) {
  if (!DEMO) return;
  try {
    await locator.evaluate((el) => el.classList.remove('__pw-demo-active'));
  } catch {}
}

export async function showClickRipple(page, x, y) {
  if (!DEMO) return;
  try {
    await page.evaluate(({ x, y }) => {
      const r = document.createElement('div');
      r.className = '__pw-demo-ripple';
      r.style.left = x + 'px';
      r.style.top = y + 'px';
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 900);
    }, { x, y });
  } catch {}
}

// ── Public demo actions ───────────────────────────────────────

export async function demoClick(page, locator, stepText) {
  await showStepBanner(page, stepText);
  if (!DEMO) {
    await locator.click();
    return;
  }
  await locator.scrollIntoViewIfNeeded();
  const pos = await moveCursorToElement(page, locator);
  await highlightElement(locator);
  try {
    if (pos) await showClickRipple(page, pos.x, pos.y);
    await locator.click();
  } finally {
    await unhighlightElement(locator);
  }
}

export async function demoFill(page, locator, value, stepText) {
  await showStepBanner(page, stepText);
  if (!DEMO) {
    await locator.fill(value);
    return;
  }
  await locator.scrollIntoViewIfNeeded();
  await moveCursorToElement(page, locator);
  await highlightElement(locator);
  try {
    await locator.fill(value);
  } finally {
    await unhighlightElement(locator);
  }
}

export async function demoPress(page, locator, key, stepText) {
  await showStepBanner(page, stepText);
  if (!DEMO) {
    await locator.press(key);
    return;
  }
  await locator.scrollIntoViewIfNeeded();
  await moveCursorToElement(page, locator);
  await highlightElement(locator);
  try {
    await locator.press(key);
  } finally {
    await unhighlightElement(locator);
  }
}

// ─────────────────────────────────────────────────────────────
// LEGACY ALIASES — so the existing login spec keeps compiling
// without changes. These map onto the demo kit above.
// ─────────────────────────────────────────────────────────────

export const installVisualKit = installDemoKit;
export const setTestTitle = setDemoTitle;
export const highlightAndClick = (page, locator, label) =>
  demoClick(page, locator, `Click: ${label}`);
export const highlightAndFill = (page, locator, value, label) =>
  demoFill(page, locator, value, `Type into ${label}`);
export const highlightAndPress = (page, locator, key, label) =>
  demoPress(page, locator, key, `Press ${key} on ${label}`);

// ─────────────────────────────────────────────────────────────
// EXTRA DEMO PRIMITIVES — select boxes, change events, dialogs
// ─────────────────────────────────────────────────────────────

export async function demoSelect(page, locator, value, stepText) {
  await showStepBanner(page, stepText);
  if (!DEMO) {
    await locator.selectOption(value);
    return;
  }
  await locator.scrollIntoViewIfNeeded();
  await moveCursorToElement(page, locator);
  await highlightElement(locator);
  try {
    await locator.selectOption(value);
  } finally {
    await unhighlightElement(locator);
  }
}

export async function demoChange(page, locator, value, stepText) {
  await showStepBanner(page, stepText);
  if (!DEMO) {
    await locator.fill(String(value));
    await locator.dispatchEvent('change');
    return;
  }
  await locator.scrollIntoViewIfNeeded();
  await moveCursorToElement(page, locator);
  await highlightElement(locator);
  try {
    await locator.fill(String(value));
    await locator.dispatchEvent('change');
  } finally {
    await unhighlightElement(locator);
  }
}

/** Print the test header so each test is visually separated in the console. */
export function logTestHeader(testInfo) {
  const sep = '─'.repeat(72);
  console.log(`\n${sep}`);
  console.log(`▶ ${testInfo.title}`);
  console.log(`  file: ${testInfo.file}`);
  console.log(sep);
}

/** Attach video / screenshot / trace paths to the test report on failure. */
export async function attachArtifactsOnFailure(testInfo) {
  if (testInfo.status === 'passed') return;
  for (const att of testInfo.attachments) {
    if (att.path) console.log(`  📎 ${att.name}: ${att.path}`);
  }
}

/** Install a confirm() handler that auto-accepts (or dismisses) the next dialog. */
export function setupConfirmHandler(page, accept = true) {
  page.once('dialog', async (dialog) => {
    if (dialog.type() === 'confirm') {
      accept ? await dialog.accept() : await dialog.dismiss();
    } else {
      await dialog.dismiss();
    }
  });
}

/** Capture every alert() into the provided array. */
export function setupAlertHandler(page, captured) {
  page.on('dialog', async (dialog) => {
    if (dialog.type() === 'alert') captured.push(dialog.message());
    await dialog.accept().catch(() => {});
  });
}

// ─────────────────────────────────────────────────────────────
// REALISTIC TEST-DATA GENERATORS (Pakistan-style)
// ─────────────────────────────────────────────────────────────

const FIRST_NAMES = ['Ali', 'Sara', 'Hassan', 'Fatima', 'Ayesha', 'Zain', 'Imran', 'Hina'];
const LAST_NAMES = ['Khan', 'Ahmed', 'Raza', 'Noor', 'Siddiqui', 'Iqbal', 'Malik', 'Shaikh'];
const STREETS = [
  'House 12, Block 4, Gulshan-e-Iqbal',
  'House 25, Phase 6, DHA',
  'Apartment 3B, Bahria Town',
  'Plot 88, F-10 Markaz',
];
const CITIES = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi'];
const ZIPS = ['75300', '54000', '44000', '46000'];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function realisticPerson(prefix = 'qa') {
  const first = pick(FIRST_NAMES);
  const last = pick(LAST_NAMES);
  const stamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 6);
  return {
    name: `${first} ${last}`,
    email: `${first.toLowerCase()}.${last.toLowerCase()}+${prefix}_${stamp}_${rand}@gmail.com`,
    password: `${pick(CITIES)}#${stamp.toString().slice(-4)}`,
  };
}

export function realisticShipping(name) {
  const idx = Math.floor(Math.random() * CITIES.length);
  return {
    shipping_name: name || `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    shipping_address: pick(STREETS),
    shipping_city: CITIES[idx],
    shipping_zip: ZIPS[idx],
  };
}

export const VALID_DEMO_PAYMENT = {
  card: '4242 4242 4242 4242',
  exp: '12/30',
  cvc: '123',
};

// ─────────────────────────────────────────────────────────────
// API SETUP HELPERS — bypass the UI for fast/clean test arrange
// ─────────────────────────────────────────────────────────────

const ADMIN_EMAIL = 'admin@shop.local';
const ADMIN_PASSWORD = 'admin123';

export async function apiAdminToken(request) {
  const res = await request.post('/api/auth/login', {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (!res.ok()) throw new Error(`Admin login failed (${res.status()})`);
  const body = await res.json();
  return { token: body.token, user: body.user };
}

export async function apiRegisterUser(request, { name, email, password }) {
  const res = await request.post('/api/auth/register', {
    data: { name, email, password },
  });
  if (!res.ok()) throw new Error(`Register failed (${res.status()})`);
  return res.json(); // { user, token }
}

/** Register a fresh realistic user via the API and return token + creds. */
export async function apiUserToken(request, prefix = 'qa') {
  const person = realisticPerson(prefix);
  const { user, token } = await apiRegisterUser(request, person);
  return { token, user, ...person };
}

/**
 * Seed localStorage with token + user so the SPA acts logged in.
 * Must be called AFTER navigating to a same-origin page.
 */
export async function loggedInAs(page, token, user) {
  await page.evaluate(({ tk, ur, tokenKey, userKey }) => {
    localStorage.setItem(tokenKey, tk);
    localStorage.setItem(userKey, JSON.stringify(ur));
  }, { tk: token, ur: user, tokenKey: TOKEN_KEY, userKey: USER_KEY });
}

// Products
export async function apiCreateProduct(request, adminToken, product) {
  const res = await request.post('/api/products', {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: product,
  });
  if (!res.ok()) throw new Error(`Create product failed (${res.status()})`);
  return (await res.json()).product;
}
export async function apiUpdateProduct(request, adminToken, id, patch) {
  const res = await request.put(`/api/products/${id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
    data: patch,
  });
  if (!res.ok()) throw new Error(`Update product failed (${res.status()})`);
  return (await res.json()).product;
}
export async function apiDeleteProduct(request, adminToken, id) {
  const res = await request.delete(`/api/products/${id}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  if (!res.ok() && res.status() !== 404) {
    throw new Error(`Delete product failed (${res.status()})`);
  }
}
export async function apiListProducts(request, params = {}) {
  const url = '/api/products' + (Object.keys(params).length
    ? '?' + new URLSearchParams(params).toString() : '');
  const res = await request.get(url);
  if (!res.ok()) throw new Error(`List products failed (${res.status()})`);
  return (await res.json()).products;
}
export async function apiGetProduct(request, id) {
  const res = await request.get(`/api/products/${id}`);
  if (!res.ok()) throw new Error(`Get product failed (${res.status()})`);
  return (await res.json()).product;
}

// Cart
export async function apiGetCart(request, userToken) {
  const res = await request.get('/api/cart', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  if (!res.ok()) throw new Error(`Get cart failed (${res.status()})`);
  return res.json();
}
export async function apiSetCartItem(request, userToken, productId, quantity) {
  const res = await request.post('/api/cart', {
    headers: { Authorization: `Bearer ${userToken}` },
    data: { product_id: productId, quantity },
  });
  if (!res.ok()) throw new Error(`Set cart failed (${res.status()})`);
  return res.json();
}
export async function apiClearCart(request, userToken) {
  const res = await request.delete('/api/cart', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  if (!res.ok()) throw new Error(`Clear cart failed (${res.status()})`);
}

// Orders
export async function apiPlaceOrder(request, userToken, shipping) {
  const res = await request.post('/api/orders', {
    headers: { Authorization: `Bearer ${userToken}` },
    data: shipping,
  });
  if (!res.ok()) throw new Error(`Place order failed (${res.status()})`);
  return (await res.json()).order;
}
export async function apiMyOrders(request, userToken) {
  const res = await request.get('/api/orders', {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  if (!res.ok()) throw new Error(`My orders failed (${res.status()})`);
  return (await res.json()).orders;
}

/** Tagged product name so QA-created data is identifiable. */
export function uniqueProductName(label = 'QA') {
  return `[QA] ${label} ${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
}
