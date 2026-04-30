async function renderNav() {
  const mount = document.getElementById('nav-mount');
  if (!mount) return;

  let cartCount = 0;
  if (Auth.isLoggedIn()) {
    try {
      const { items } = await API.getCart();
      cartCount = items.reduce((s, i) => s + i.quantity, 0);
    } catch {}
  }

  const links = [];
  links.push(`<a href="/index.html">Shop</a>`);
  links.push(
    `<a href="/cart.html">Cart${cartCount ? ` <span class="cart-count">${cartCount}</span>` : ''}</a>`
  );
  if (Auth.isLoggedIn()) {
    links.push(`<a href="/orders.html">My Orders</a>`);
    if (Auth.isAdmin()) {
      links.push(`<a href="/admin.html" class="admin-link">Admin</a>`);
    }
    const name = Auth.user?.name || 'Account';
    links.push(
      `<span class="muted">${name}</span>`,
      `<a href="#" id="logout-link">Logout</a>`
    );
  } else {
    links.push(`<a href="/login.html">Login</a>`);
    links.push(`<a href="/register.html">Register</a>`);
  }

  mount.innerHTML = `
    <header class="navbar">
      <div class="nav-inner">
        <a class="brand" href="/index.html">Shopling</a>
        <nav>${links.join('')}</nav>
      </div>
    </header>`;

  const logout = document.getElementById('logout-link');
  if (logout) {
    logout.addEventListener('click', (e) => {
      e.preventDefault();
      Auth.clear();
      location.href = '/index.html';
    });
  }
}

document.addEventListener('DOMContentLoaded', renderNav);
