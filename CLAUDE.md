# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install
cp .env.example .env      # Windows: copy .env.example .env
npm start                 # node server.js
npm run dev               # node --watch server.js (auto-restart)
```

App runs at http://localhost:3000. There is no test runner, linter, or build step configured.

## Runtime requirements

- **Node >= 22.5.0** is mandatory: the SQLite layer uses the built-in `node:sqlite` (`DatabaseSync`) module, not an npm package. There is no `better-sqlite3` / `sqlite3` dependency in `package.json` — do not add one and do not require one. If you bump dependencies, keep this constraint in mind.
- `JWT_SECRET` falls back to a dev string in `middleware/auth.js` when unset, so the server boots without `.env`. Production deployments must set it.

## Architecture

This is an Express + vanilla-JS monolith. The backend exposes a JSON API under `/api/*` and serves the `public/` directory as static assets — there is no bundler, framework, or template engine on either side.

**Boot sequence (`server.js`):** requiring `./db/database` has the side effect of opening `db/data.sqlite`, running `CREATE TABLE IF NOT EXISTS` for all five tables, and seeding the admin user (`admin@shop.local` / `admin123`) plus 8 sample products if those tables are empty. The DB module exports a single shared `db` instance that every route imports directly — there is no repository/model layer. Routes write inline SQL against this instance.

**Auth model:** stateless JWT in `Authorization: Bearer …`. `middleware/auth.js` exposes `authRequired` (verifies token, loads fresh user row into `req.user`) and `adminRequired` (wraps `authRequired` then checks `req.user.role === 'admin'`). Tokens are signed with 7-day expiry and contain only `{id, role}`; the user row is re-fetched on every request, so role/permission changes take effect immediately.

**Transactional invariants worth knowing before editing:**
- `routes/orders.js` POST `/`: wraps order creation in `BEGIN`/`COMMIT` and decrements stock via `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`. It checks `result.changes === 0` to detect a race and `ROLLBACK`s — this is the atomicity guarantee for overselling. Preserve this pattern; do not replace with a read-then-write.
- `routes/cart.js` POST `/`: uses `INSERT … ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = excluded.quantity` — the body's `quantity` **replaces** the existing quantity rather than adding to it. The unique constraint `(user_id, product_id)` on `cart_items` is what makes this work.
- `db/database.js` enables `PRAGMA foreign_keys = ON` and uses `ON DELETE CASCADE` from `cart_items` and `order_items` — deleting a user or order cleans up dependents automatically, but `orders.user_id` and `order_items.product_id` are *not* cascading (orders are preserved as historical records even if the product is later deleted, which is why `order_items` snapshots `product_name` and `unit_price`).

**Frontend (`public/`):** Each HTML page loads `js/api.js` (shared `Auth` localStorage wrapper, `API.*` fetch helpers, and DOM utilities `el`/`qs`/`money`) plus a page-specific script. The token lives in `localStorage` under `shop_token`; `api()` automatically attaches it as a Bearer header. Pages that require auth call `requireAuth()` which redirects to `/login.html?next=…`. There is no SPA router — navigation is plain `<a href>` between HTML files.

## Adding endpoints

Mount new routers in `server.js` under `/api/<name>`. Inside the router, `require('../db/database')` for the shared connection and `require('../middleware/auth')` for `authRequired` / `adminRequired`. The global error handler at the bottom of `server.js` turns thrown errors into JSON `{error}` responses, but route handlers in this codebase generally catch and respond explicitly with a status code instead of throwing.
