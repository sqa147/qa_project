const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

const db = new DatabaseSync(path.join(__dirname, 'data.sqlite'));
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price REAL NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    category TEXT NOT NULL DEFAULT 'general',
    image_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    UNIQUE (user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id),
    total REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'paid',
    shipping_name TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    shipping_city TEXT NOT NULL,
    shipping_zip TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    product_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL
  );
`);

const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (userCount === 0) {
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')"
  ).run('Admin', 'admin@shop.local', hash);
  console.log('Seeded admin user: admin@shop.local / admin123');
}

const productCount = db.prepare('SELECT COUNT(*) AS c FROM products').get().c;
if (productCount === 0) {
  const sample = [
    {
      name: 'Wireless Headphones',
      description: 'Over-ear Bluetooth headphones with 30h battery life.',
      price: 89.99,
      stock: 25,
      category: 'electronics',
      image_url: 'https://picsum.photos/seed/headphones/600/400',
    },
    {
      name: 'Smart Watch',
      description: 'Tracks steps, heart rate, and sleep. Water resistant.',
      price: 149.0,
      stock: 15,
      category: 'electronics',
      image_url: 'https://picsum.photos/seed/watch/600/400',
    },
    {
      name: 'Running Shoes',
      description: 'Lightweight, breathable running shoes for daily training.',
      price: 74.5,
      stock: 40,
      category: 'fashion',
      image_url: 'https://picsum.photos/seed/shoes/600/400',
    },
    {
      name: 'Leather Wallet',
      description: 'Handcrafted full-grain leather bifold wallet.',
      price: 39.0,
      stock: 50,
      category: 'fashion',
      image_url: 'https://picsum.photos/seed/wallet/600/400',
    },
    {
      name: 'Ceramic Coffee Mug',
      description: '350ml matte-finish ceramic mug, dishwasher safe.',
      price: 12.5,
      stock: 100,
      category: 'home',
      image_url: 'https://picsum.photos/seed/mug/600/400',
    },
    {
      name: 'Desk Lamp',
      description: 'LED desk lamp with 3 brightness levels and USB charging.',
      price: 29.99,
      stock: 30,
      category: 'home',
      image_url: 'https://picsum.photos/seed/lamp/600/400',
    },
    {
      name: 'Cookbook: Weeknight Dinners',
      description: '120 fast recipes for busy weeknights.',
      price: 22.0,
      stock: 60,
      category: 'books',
      image_url: 'https://picsum.photos/seed/cookbook/600/400',
    },
    {
      name: 'Yoga Mat',
      description: 'Non-slip 6mm yoga mat with carry strap.',
      price: 34.0,
      stock: 45,
      category: 'fitness',
      image_url: 'https://picsum.photos/seed/yogamat/600/400',
    },
  ];
  const insert = db.prepare(
    'INSERT INTO products (name, description, price, stock, category, image_url) VALUES (?, ?, ?, ?, ?, ?)'
  );
  db.exec('BEGIN');
  try {
    for (const p of sample) {
      insert.run(p.name, p.description, p.price, p.stock, p.category, p.image_url);
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  console.log(`Seeded ${sample.length} products`);
}

module.exports = db;
