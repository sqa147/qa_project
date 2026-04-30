const express = require('express');
const db = require('../db/database');
const { authRequired } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired);

function getCart(userId) {
  const items = db
    .prepare(
      `SELECT ci.id, ci.product_id, ci.quantity,
              p.name, p.price, p.image_url, p.stock
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
        WHERE ci.user_id = ?
        ORDER BY ci.id`
    )
    .all(userId);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return { items, subtotal: Number(subtotal.toFixed(2)) };
}

router.get('/', (req, res) => {
  res.json(getCart(req.user.id));
});

router.post('/', (req, res) => {
  const { product_id, quantity = 1 } = req.body || {};
  const qty = Number(quantity);
  if (!product_id || !Number.isFinite(qty) || qty < 1) {
    return res.status(400).json({ error: 'product_id and positive quantity required' });
  }
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(product_id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (qty > product.stock) {
    return res.status(400).json({ error: `Only ${product.stock} in stock` });
  }

  db.prepare(
    `INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)
     ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity`
  ).run(req.user.id, product_id, qty);

  res.json(getCart(req.user.id));
});

router.delete('/:productId', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(
    req.user.id,
    req.params.productId
  );
  res.json(getCart(req.user.id));
});

router.delete('/', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
  res.json(getCart(req.user.id));
});

module.exports = router;
module.exports.getCart = getCart;
