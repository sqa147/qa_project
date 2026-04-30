const content = document.getElementById('content');
const id = getQueryParam('id');

async function load() {
  if (!id) {
    content.innerHTML = '<p class="error">No product specified.</p>';
    return;
  }
  try {
    const { product } = await API.getProduct(id);
    render(product);
  } catch (err) {
    content.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function render(p) {
  content.innerHTML = `
    <a href="/index.html" class="muted">&larr; Back to shop</a>
    <div class="product-detail" style="margin-top:12px">
      <img src="${p.image_url}" alt="${p.name}" />
      <div>
        <div class="category muted" style="text-transform:uppercase;font-size:12px">${p.category}</div>
        <h1 style="margin:6px 0 12px">${p.name}</h1>
        <div style="font-size:28px;font-weight:700;margin-bottom:12px">${money(p.price)}</div>
        <p>${p.description || ''}</p>
        <p>${p.stock > 0 ? `<span class="badge green">In stock: ${p.stock}</span>` : '<span class="badge">Out of stock</span>'}</p>
        <div class="form-row" style="max-width:120px">
          <label for="qty">Quantity</label>
          <input type="number" id="qty" min="1" max="${p.stock}" value="1" ${p.stock === 0 ? 'disabled' : ''} />
        </div>
        <button class="btn" id="add-btn" ${p.stock === 0 ? 'disabled' : ''}>Add to cart</button>
        <div id="feedback"></div>
      </div>
    </div>`;

  const fb = document.getElementById('feedback');
  document.getElementById('add-btn').addEventListener('click', async () => {
    if (!Auth.isLoggedIn()) {
      location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search);
      return;
    }
    const qty = Number(document.getElementById('qty').value);
    try {
      const { items } = await API.getCart();
      const existing = items.find((i) => i.product_id === p.id);
      const target = (existing ? existing.quantity : 0) + qty;
      await API.setCartItem(p.id, target);
      fb.innerHTML = `<p class="success">Added to cart. <a href="/cart.html">View cart</a></p>`;
      renderNav();
    } catch (err) {
      fb.innerHTML = `<p class="error">${err.message}</p>`;
    }
  });
}

load();
