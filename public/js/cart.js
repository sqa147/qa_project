const content = document.getElementById('content');

async function load() {
  if (!requireAuth()) return;
  try {
    const cart = await API.getCart();
    render(cart);
  } catch (err) {
    content.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function render(cart) {
  if (cart.items.length === 0) {
    content.innerHTML = `
      <div class="empty">
        <p>Your cart is empty.</p>
        <a class="btn" href="/index.html">Start shopping</a>
      </div>`;
    return;
  }

  const rows = cart.items
    .map(
      (i) => `
    <div class="cart-item" data-id="${i.product_id}">
      <img src="${i.image_url}" alt="${i.name}" />
      <div>
        <a href="/product.html?id=${i.product_id}"><strong>${i.name}</strong></a>
        <div class="muted">${money(i.price)} each</div>
      </div>
      <input type="number" min="1" max="${i.stock}" value="${i.quantity}" class="qty" />
      <div><strong>${money(i.price * i.quantity)}</strong></div>
      <button class="btn secondary sm remove">Remove</button>
    </div>`
    )
    .join('');

  content.innerHTML = `
    <div class="layout-2col">
      <div>
        ${rows}
      </div>
      <div class="summary">
        <h3>Summary</h3>
        <div class="row"><span>Subtotal</span><span>${money(cart.subtotal)}</span></div>
        <div class="row"><span>Shipping</span><span>Free</span></div>
        <div class="row total"><span>Total</span><span>${money(cart.subtotal)}</span></div>
        <button class="btn" id="checkout-btn" style="width:100%;margin-top:14px">Checkout</button>
        <button class="btn secondary" id="clear-btn" style="width:100%;margin-top:8px">Clear cart</button>
      </div>
    </div>`;

  document.querySelectorAll('.cart-item').forEach((row) => {
    const id = Number(row.dataset.id);
    row.querySelector('.qty').addEventListener('change', async (e) => {
      const q = Math.max(1, Number(e.target.value));
      try {
        const updated = await API.setCartItem(id, q);
        render(updated);
        renderNav();
      } catch (err) {
        alert(err.message);
      }
    });
    row.querySelector('.remove').addEventListener('click', async () => {
      const updated = await API.removeCartItem(id);
      render(updated);
      renderNav();
    });
  });

  document.getElementById('checkout-btn').addEventListener('click', () => {
    location.href = '/checkout.html';
  });
  document.getElementById('clear-btn').addEventListener('click', async () => {
    if (!confirm('Clear all items from cart?')) return;
    const updated = await API.clearCart();
    render(updated);
    renderNav();
  });
}

load();
