const content = document.getElementById('content');

async function load() {
  if (!requireAuth()) return;
  const placed = getQueryParam('placed');
  try {
    const { orders } = await API.myOrders();
    render(orders, placed);
    renderNav();
  } catch (err) {
    content.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function render(orders, placed) {
  if (orders.length === 0) {
    content.innerHTML = `<div class="empty">You have no orders yet. <a href="/index.html">Shop now</a>.</div>`;
    return;
  }
  let html = '';
  if (placed) {
    html += `<p class="success">Order #${placed} placed successfully!</p>`;
  }
  html += orders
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
  content.innerHTML = html;
}

load();
