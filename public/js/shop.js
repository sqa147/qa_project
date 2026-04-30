const searchInput = document.getElementById('search');
const categorySelect = document.getElementById('category');
const grid = document.getElementById('grid');
const emptyNote = document.getElementById('empty');

let debounceId = null;

async function loadCategories() {
  try {
    const { categories } = await API.listCategories();
    for (const c of categories) {
      const o = document.createElement('option');
      o.value = c;
      o.textContent = c.charAt(0).toUpperCase() + c.slice(1);
      categorySelect.appendChild(o);
    }
  } catch {}
}

async function loadProducts() {
  const params = {};
  if (searchInput.value.trim()) params.search = searchInput.value.trim();
  if (categorySelect.value) params.category = categorySelect.value;
  try {
    const { products } = await API.listProducts(params);
    render(products);
  } catch (err) {
    grid.innerHTML = `<p class="error">${err.message}</p>`;
  }
}

function render(products) {
  grid.innerHTML = '';
  emptyNote.style.display = products.length ? 'none' : 'block';
  for (const p of products) {
    const card = el('a', { class: 'product-card', href: `/product.html?id=${p.id}` },
      el('img', { src: p.image_url, alt: p.name, loading: 'lazy' }),
      el('div', { class: 'info' },
        el('div', { class: 'category' }, p.category),
        el('div', { class: 'name' }, p.name),
        el('div', { class: 'price' }, money(p.price)),
        p.stock > 0
          ? el('span', { class: 'badge green' }, `In stock: ${p.stock}`)
          : el('span', { class: 'badge' }, 'Out of stock')
      )
    );
    grid.appendChild(card);
  }
}

searchInput.addEventListener('input', () => {
  clearTimeout(debounceId);
  debounceId = setTimeout(loadProducts, 200);
});
categorySelect.addEventListener('change', loadProducts);

loadCategories();
loadProducts();
