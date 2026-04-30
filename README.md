# Ecommerce

A full-stack ecommerce app built with Node.js, Express, SQLite, and vanilla JS.

## Features

- User registration & login (JWT auth, bcrypt password hashing)
- Product catalog with search and category filters
- Product detail pages
- Shopping cart (persisted per user in the database)
- Checkout + order placement (stock is decremented atomically)
- Order history
- Admin panel: create / edit / delete products, view all orders

## Quick start

```bash
npm install
cp .env.example .env      # on Windows: copy .env.example .env
npm start
```

Then open <http://localhost:3000>.

On first run the database is created at `db/data.sqlite`, seeded with 8 sample
products and a default admin account:

- **Admin:** `admin@shop.local` / `admin123`

Register any other account from the UI — regular users cannot access the admin
panel.

## Project layout

```
server.js               Express entry point
db/database.js          SQLite init + schema + seed
middleware/             auth & admin guards
routes/                 auth, products, cart, orders
public/                 HTML pages, JS, CSS (served as static assets)
```

## API overview

| Method | Path                       | Auth    | Description                     |
| ------ | -------------------------- | ------- | ------------------------------- |
| POST   | /api/auth/register         | -       | Create account                  |
| POST   | /api/auth/login            | -       | Get JWT                         |
| GET    | /api/auth/me               | user    | Current user                    |
| GET    | /api/products              | -       | List / search / filter products |
| GET    | /api/products/:id          | -       | Product detail                  |
| POST   | /api/products              | admin   | Create product                  |
| PUT    | /api/products/:id          | admin   | Update product                  |
| DELETE | /api/products/:id          | admin   | Delete product                  |
| GET    | /api/cart                  | user    | Current cart                    |
| POST   | /api/cart                  | user    | Add / update cart item          |
| DELETE | /api/cart/:productId       | user    | Remove cart item                |
| DELETE | /api/cart                  | user    | Clear cart                      |
| POST   | /api/orders                | user    | Place order from cart           |
| GET    | /api/orders                | user    | List user's orders              |
| GET    | /api/orders/all            | admin   | List all orders                 |
| GET    | /api/orders/:id            | user    | Order detail                    |
