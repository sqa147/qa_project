const express = require('express');
const db = require('../db/database');
const { authRequired, adminRequired } = require('../middleware/auth');

const router = express.Router();

function loadOrderItems(orderId) {
  return db
    .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id')
    .all(orderId);
}

router.get('/all', adminRequired, (_req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, u.email AS user_email, u.name AS user_name
         FROM orders o
         JOIN users u ON u.id = o.user_id
        ORDER BY o.created_at DESC`
    )
    .all();
  for (const o of orders) o.items = loadOrderItems(o.id);
  res.json({ orders });
});

router.get('/', authRequired, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
    .all(req.user.id);
  for (const o of orders) o.items = loadOrderItems(o.id);
  res.json({ orders });
});

router.get('/:id', authRequired, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  if (order.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not authorized' });
  }
  order.items = loadOrderItems(order.id);
  res.json({ order });
});

router.post('/', authRequired, (req, res) => {
  const { shipping_name, shipping_address, shipping_city, shipping_zip } = req.body || {};
  if (!shipping_name || !shipping_address || !shipping_city || !shipping_zip) {
    return res.status(400).json({ error: 'Shipping details are required' });
  }

  const cartItems = db
    .prepare(
      `SELECT ci.product_id, ci.quantity, p.name, p.price, p.stock
         FROM cart_items ci JOIN products p ON p.id = ci.product_id
        WHERE ci.user_id = ?`
    )
    .all(req.user.id);

  if (cartItems.length === 0) {
    return res.status(400).json({ error: 'Cart is empty' });
  }
  for (const item of cartItems) {
    if (item.quantity > item.stock) {
      return res
        .status(400)
        .json({ error: `Not enough stock for ${item.name} (only ${item.stock} left)` });
    }
  }

  const total = cartItems.reduce((s, i) => s + i.price * i.quantity, 0);

  db.exec('BEGIN');
  try {
    const { lastInsertRowid: orderId } = db
      .prepare(
        `INSERT INTO orders
           (user_id, total, shipping_name, shipping_address, shipping_city, shipping_zip)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        Number(total.toFixed(2)),
        shipping_name,
        shipping_address,
        shipping_city,
        shipping_zip
      );
    const insertItem = db.prepare(
      'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)'
    );
    const decStock = db.prepare(
      'UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?'
    );
    for (const item of cartItems) {
      insertItem.run(orderId, item.product_id, item.name, item.price, item.quantity);
      const r = decStock.run(item.quantity, item.product_id, item.quantity);
      if (r.changes === 0) throw new Error(`Stock changed for ${item.name}`);
    }
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    db.exec('COMMIT');

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    order.items = loadOrderItems(orderId);
    res.status(201).json({ order });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
