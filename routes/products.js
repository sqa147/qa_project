const express = require('express');
const db = require('../db/database');
const { adminRequired } = require('../middleware/auth');

const router = express.Router();

router.get('/', (req, res) => {
  const { search, category } = req.query;
  const clauses = [];
  const params = [];
  if (search) {
    clauses.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category) {
    clauses.push('category = ?');
    params.push(category);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const products = db
    .prepare(`SELECT * FROM products ${where} ORDER BY created_at DESC`)
    .all(...params);
  res.json({ products });
});

router.get('/categories', (_req, res) => {
  const rows = db
    .prepare('SELECT DISTINCT category FROM products ORDER BY category')
    .all();
  res.json({ categories: rows.map((r) => r.category) });
});

router.get('/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json({ product });
});

router.post('/', adminRequired, (req, res) => {
  const { name, description = '', price, stock = 0, category = 'general', image_url = '' } =
    req.body || {};
  if (!name || price == null) {
    return res.status(400).json({ error: 'Name and price are required' });
  }
  const result = db
    .prepare(
      'INSERT INTO products (name, description, price, stock, category, image_url) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name, description, Number(price), Number(stock), category, image_url);
  const product = db
    .prepare('SELECT * FROM products WHERE id = ?')
    .get(result.lastInsertRowid);
  res.status(201).json({ product });
});

router.put('/:id', adminRequired, (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Product not found' });
  const merged = {
    name: req.body.name ?? existing.name,
    description: req.body.description ?? existing.description,
    price: req.body.price != null ? Number(req.body.price) : existing.price,
    stock: req.body.stock != null ? Number(req.body.stock) : existing.stock,
    category: req.body.category ?? existing.category,
    image_url: req.body.image_url ?? existing.image_url,
  };
  db.prepare(
    'UPDATE products SET name = ?, description = ?, price = ?, stock = ?, category = ?, image_url = ? WHERE id = ?'
  ).run(
    merged.name,
    merged.description,
    merged.price,
    merged.stock,
    merged.category,
    merged.image_url,
    req.params.id
  );
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json({ product });
});

router.delete('/:id', adminRequired, (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Product not found' });
  res.json({ ok: true });
});

module.exports = router;
