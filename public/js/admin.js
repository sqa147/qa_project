const tabProducts = document.getElementById('tab-products');
const tabOrders = document.getElementById('tab-orders');

function gate() {
  if (!Auth.isLoggedIn()) {
    location.href = '/login.html?next=' + encodeURIComponent(location.pathname);
    return false;
  }
  if (!Auth.isAdmin()) {
    document.querySelector('main').innerHTML = '<p class="error">Admin access required.</p>';
    return false;
  }
  return true;
}

document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const name = btn.dataset.tab;
    tabProducts.style.display = name === 'products' ? '' : 'none';
    tabOrders.style.display = name === 'orders' ? '' : 'none';
    if (name === 'orders') loadOrders();
  });
});

// ---------- Products tab ----------

async function loadProducts() {
  tabProducts.innerHTML = '<p class="muted">Loading...</p>';
  try {
    const { products } = await API.listProducts();
    renderProducts(products);
  } catch (err) {
    tabProducts.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function productFormHtml(p = null) {
  const isEdit = !!p;
  return `
    <form class="card" id="product-form" style="margin-bottom:20px">
      <h3>${isEdit ? `Edit product #${p.id}` : 'Add new product'}</h3>
      <div class="form-grid">
        <div class="form-row">
          <label>Name</label>
          <input name="name" value="${p?.name ?? ''}" required />
        </div>
        <div class="form-row">
          <label>Category</label>
          <input name="category" value="${p?.category ?? 'general'}" />
        </div>
        <div class="form-row">
          <label>Price</label>
          <input name="price" type="number" step="0.01" min="0" value="${p?.price ?? ''}" required />
        </div>
        <div class="form-row">
          <label>Stock</label>
          <input name="stock" type="number" min="0" value="${p?.stock ?? 0}" />
        </div>
      </div>
      <div class="form-row">
        <label>Image URL</label>
        <input name="image_url" value="${p?.image_url ?? ''}" />
      </div>
      <div class="form-row">
        <label>Description</label>
        <textarea name="description" rows="3">${p?.description ?? ''}</textarea>
      </div>
      <button class="btn" type="submit">${isEdit ? 'Save changes' : 'Create product'}</button>
      ${isEdit ? '<button class="btn secondary" type="button" id="cancel-edit">Cancel</button>' : ''}
      <div id="form-feedback"></div>
    </form>`;
}

function renderProducts(products) {
  tabProducts.innerHTML =
    productFormHtml() +
    `<div class="card">
       <h3>Existing products</h3>
       <table>
         <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th></th></tr></thead>
         <tbody>
           ${products.map((p) => `
             <tr data-id="${p.id}">
               <td>${p.id}</td>
               <td>${p.name}</td>
               <td>${p.category}</td>
               <td>${money(p.price)}</td>
               <td>${p.stock}</td>
               <td>
                 <button class="btn sm secondary edit">Edit</button>
                 <button class="btn sm danger delete">Delete</button>
               </td>
             </tr>`).join('')}
         </tbody>
       </table>
     </div>`;

  bindProductForm(null);
  tabProducts.querySelectorAll('tr[data-id]').forEach((tr) => {
    const id = Number(tr.dataset.id);
    tr.querySelector('.edit').addEventListener('click', () => {
      const p = products.find((x) => x.id === id);
      tabProducts.querySelector('#product-form').outerHTML = productFormHtml(p);
      bindProductForm(p);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    tr.querySelector('.delete').addEventListener('click', async () => {
      if (!confirm('Delete this product?')) return;
      try {
        await API.deleteProduct(id);
        loadProducts();
      } catch (err) {
        alert(err.message);
      }
    });
  });
}

function bindProductForm(editing) {
  const form = document.getElementById('product-form');
  const cancel = document.getElementById('cancel-edit');
  if (cancel) cancel.addEventListener('click', loadProducts);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fb = document.getElementById('form-feedback');
    fb.innerHTML = '';
    const body = Object.fromEntries(new FormData(form).entries());
    body.price = Number(body.price);
    body.stock = Number(body.stock || 0);
    try {
      if (editing) {
        await API.updateProduct(editing.id, body);
      } else {
        await API.createProduct(body);
      }
      loadProducts();
    } catch (err) {
      fb.innerHTML = `<p class="error">${err.message}</p>`;
    }
  });
}

// ---------- Orders tab ----------

async function loadOrders() {
  tabOrders.innerHTML = '<p class="muted">Loading...</p>';
  try {
    const { orders } = await API.allOrders();
    if (orders.length === 0) {
      tabOrders.innerHTML = '<div class="empty">No orders yet.</div>';
      return;
    }
    tabOrders.innerHTML = orders
      .map((o) => `
        <div class="order-card">
          <div class="head">
            <div>
              <strong>Order #${o.id}</strong>
              <span class="badge green" style="margin-left:8px">${o.status}</span>
            </div>
            <div class="muted">${o.created_at}</div>
          </div>
          <div class="muted" style="margin-bottom:10px">
            ${o.user_name} &lt;${o.user_email}&gt; &middot;
            Ship to: ${o.shipping_name}, ${o.shipping_address}, ${o.shipping_city} ${o.shipping_zip}
          </div>
          <table>
            <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Line total</th></tr></thead>
            <tbody>
              ${o.items.map((i) => `
                <tr>
                  <td>${i.product_name}</td>
                  <td>${i.quantity}</td>
                  <td>${money(i.unit_price)}</td>
                  <td>${money(i.unit_price * i.quantity)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
          <div style="text-align:right;margin-top:10px"><strong>Total: ${money(o.total)}</strong></div>
        </div>`)
      .join('');
  } catch (err) {
    tabOrders.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

if (gate()) loadProducts();
