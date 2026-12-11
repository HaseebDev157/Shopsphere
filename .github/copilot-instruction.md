# Shopsphere - project instructions

Shopsphere is an online storefront for a software engineering course project.
Roles: customer, seller, admin. Payment: cash on delivery only (a payment gateway
may be added later). Do not add payment gateway code unless asked.

## Stack (do not change it)
- Frontend: plain HTML, CSS and vanilla JavaScript in /frontend. NO React, NO Next.js,
  NO build tools. Pages load scripts with <script> tags in this order:
  supabase-js CDN, js/config.js, js/supabaseClient.js, js/api.js, js/auth.js.
- Backend: Node.js + Express 5 in /backend, ES modules (import/export, "type": "module").
- Database/Auth: Supabase (PostgreSQL, RLS). 

## Folder structure
backend/src/{config,controllers,middleware,routes,services,utils}, server.js
frontend/{index.html, css/style.css, js/, pages/{customer,seller,admin}}

## Backend rules
- Pattern: routes -> controllers -> (services). Register routes in backend/src/server.js.
- Protect routes with `auth` (middleware/auth.js) and `allowRoles(...)` (middleware/role.js).
- The backend uses the Supabase service_role key, which bypasses RLS, so every controller
  must check ownership/role in code (e.g. a seller may only change their own products).
- Multi-step writes (orders, stock changes) must be done in Postgres functions (rpc) so they
  are atomic. Existing: place_order, cancel_order.
- Respond with JSON; errors as { message: "..." } with proper status codes.
- Never put secrets in code. Keys live in backend/.env and are never committed.

## Frontend rules
- Call the backend only through `apiFetch(path, options)` from js/api.js.
- Protect pages with `requireRole([...], loginPath)` from js/auth.js.
- Always wrap user-supplied text with `escapeHtml()` before putting it in innerHTML.
- Use `formatPrice()` for money. Reuse the existing CSS classes in css/style.css
  (.container, .panel, .grid, .card, .table-wrap, .badge, .stat-card, .quick-links, .actions).
- Relative paths: pages/ files use ../ ; pages/seller|customer|admin use ../../

## Database tables
profiles(id, full_name, email, role, is_approved), categories, products(seller_id, category_id,
name, description, price, stock, image_url, is_active), cart_items, orders(customer_id, total,
status, shipping_address, phone, payment_method, payment_status), order_items(order_id,
product_id, seller_id, quantity, price).

## Style
- Beginner friendly, short comments, small functions, consistent naming.
- Make the smallest change that solves the task. Do not rewrite unrelated files.
- Show every file changed and say where it goes.