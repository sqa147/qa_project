const content = document.getElementById('content');

async function load() {
  if (!requireAuth()) return;
  try {
    const cart = await API.getCart();
    if (cart.items.length === 0) {
      content.innerHTML = `<div class="empty">Cart is empty. <a href="/index.html">Go shopping</a>.</div>`;
      return;
    }
    render(cart);
  } catch (err) {
    content.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function render(cart) {
  const itemRows = cart.items
    .map(
      (i) => `<div class="row"><span>${i.name} &times; ${i.quantity}</span><span>${money(i.price * i.quantity)}</span></div>`
    )
    .join('');

  content.innerHTML = `
    <div class="layout-2col">
      <form id="checkout-form" class="card">
        <h3>Shipping details</h3>
        <div class="form-row">
          <label for="name">Full name</label>
          <input id="name" required value="${Auth.user?.name || ''}" />
        </div>
        <div class="form-row">
          <label for="address">Address</label>
          <input id="address" required />
        </div>
        <div class="form-grid">
          <div class="form-row">
            <label for="city">City</label>
            <input id="city" required />
          </div>
          <div class="form-row">
            <label for="zip">ZIP / Postcode</label>
            <input id="zip" required />
          </div>
        </div>

        <h3 style="margin-top:18px">Payment (demo)</h3>
        <div class="form-row">
          <label for="card">Card number</label>
          <input id="card" placeholder="4242 4242 4242 4242" required />
        </div>
        <div class="form-grid">
          <div class="form-row">
            <label for="exp">Expiry</label>
            <input id="exp" placeholder="MM/YY" required />
          </div>
          <div class="form-row">
            <label for="cvc">CVC</label>
            <input id="cvc" placeholder="123" required />
          </div>
        </div>
        <p class="muted">No real payment is processed — payment details are not sent to the server.</p>

        <button class="btn" type="submit" id="place">Place order</button>
        <div id="feedback"></div>
      </form>

      <div class="summary">
        <h3>Order summary</h3>
        ${itemRows}
        <div class="row total"><span>Total</span><span>${money(cart.subtotal)}</span></div>
      </div>
    </div>`;

  document.getElementById('checkout-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('place');
    const fb = document.getElementById('feedback');
    btn.disabled = true;
    fb.innerHTML = '';
    try {
      const { order } = await API.placeOrder({
        shipping_name: document.getElementById('name').value.trim(),
        shipping_address: document.getElementById('address').value.trim(),
        shipping_city: document.getElementById('city').value.trim(),
        shipping_zip: document.getElementById('zip').value.trim(),
      });
      location.href = `/orders.html?placed=${order.id}`;
    } catch (err) {
      fb.innerHTML = `<p class="error">${err.message}</p>`;
      btn.disabled = false;
    }
  });
}

load();
