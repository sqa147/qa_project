const TOKEN_KEY = 'shop_token';
const USER_KEY = 'shop_user';

const Auth = {
  get token() { return localStorage.getItem(TOKEN_KEY); },
  get user() {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  set(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  isAdmin() { return this.user && this.user.role === 'admin'; },
  isLoggedIn() { return !!this.token; },
};

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (Auth.token) headers.Authorization = `Bearer ${Auth.token}`;
  const res = await fetch(`/api${path}`, { ...options, headers });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    const msg = (data && data.error) || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

const API = {
  register: (body) => api('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => api('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => api('/auth/me'),

  listProducts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return api(`/products${qs ? '?' + qs : ''}`);
  },
  getProduct: (id) => api(`/products/${id}`),
  listCategories: () => api('/products/categories'),
  createProduct: (body) => api('/products', { method: 'POST', body: JSON.stringify(body) }),
  updateProduct: (id, body) => api(`/products/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteProduct: (id) => api(`/products/${id}`, { method: 'DELETE' }),

  getCart: () => api('/cart'),
  setCartItem: (product_id, quantity) =>
    api('/cart', { method: 'POST', body: JSON.stringify({ product_id, quantity }) }),
  removeCartItem: (product_id) => api(`/cart/${product_id}`, { method: 'DELETE' }),
  clearCart: () => api('/cart', { method: 'DELETE' }),

  placeOrder: (body) => api('/orders', { method: 'POST', body: JSON.stringify(body) }),
  myOrders: () => api('/orders'),
  allOrders: () => api('/orders/all'),
};

function money(n) {
  return '$' + Number(n).toFixed(2);
}

function qs(selector, root = document) {
  return root.querySelector(selector);
}

function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v !== null && v !== undefined) e.setAttribute(k, v);
  }
  for (const c of children) {
    if (c == null) continue;
    e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return e;
}

function getQueryParam(key) {
  return new URLSearchParams(location.search).get(key);
}

function requireAuth() {
  if (!Auth.isLoggedIn()) {
    location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
    return false;
  }
  return true;
}
