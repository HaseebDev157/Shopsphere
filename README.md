# 🛍️ ShopSphere

**ShopSphere** is a multi-vendor online marketplace where sellers list their products, customers browse and order with **Cash on Delivery**, and admins manage the whole platform. Customers can also contact sellers directly through **WhatsApp**.

🔗 **Live demo:** [https://shop-sphe.netlify.app](https://shop-sphe.netlify.app/)

---

## ✨ Features

### 👤 Customers
- Browse products by category, with search, price range filter and sorting
- Product details page with ratings and reviews
- Shopping cart (add, update quantity, remove)
- Place orders with Cash on Delivery
- Track order status and cancel pending orders
- Order or ask questions through the seller's WhatsApp in one tap
- Review products after they have been delivered
- Profile management, forgot / reset password

### 🏪 Sellers
- Seller dashboard with order and product statistics
- Add, edit, hide and delete products
- Manage incoming orders and update item status (processing → shipped → delivered)
- View customer reviews on their products
- Seller accounts must be **approved by an admin** before they can log in

### 🛡️ Admin
- Platform dashboard with users, sellers, products and order counts
- Approve or reject sellers
- Manage users and change roles
- Activate / deactivate products
- Monitor all orders and moderate reviews

### 🔐 General
- Role-based access control (`customer`, `seller`, `admin`)
- Secure authentication with Supabase Auth
- Responsive design for mobile and desktop
- Link previews (Open Graph) when sharing on WhatsApp and social media

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript |
| Backend | Node.js, Express 5 |
| Database and Auth | Supabase (PostgreSQL + Supabase Auth) |
| Frontend hosting | Netlify |
| Backend hosting | Render |

---

## 📁 Project Structure

```
Shopsphere/
├── frontend/
│   ├── index.html              # Home / product listing
│   ├── css/                    # Stylesheets
│   ├── js/                     # config, supabase client, api helper, auth helpers
│   └── pages/
│       ├── login.html, signup.html, forgot-password.html, reset-password.html
│       ├── product.html
│       ├── customer/           # cart, orders, profile
│       ├── seller/             # dashboard, products, orders, reviews, profile
│       └── admin/              # dashboard, users, sellers, products, orders, reviews
└── backend/
    └── src/
        ├── server.js
        ├── config/             # Supabase client
        ├── middleware/         # auth + role checks
        ├── routes/
        └── controllers/
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 18 or newer
- A free [Supabase](https://supabase.com/) project

### 1. Clone the repository
```bash
git clone https://github.com/<your-username>/Shopsphere.git
cd Shopsphere
```

### 2. Set up the database
Create these tables in the Supabase **SQL Editor**: `profiles`, `categories`, `products`, `cart_items`, `orders`, `order_items`, `product_reviews`, plus the database functions used for placing and cancelling orders.

> Tip: export your schema from Supabase and keep it in the repo as `database/schema.sql` so others can set the project up quickly.

### 3. Run the backend
```bash
cd backend
npm install
```

Create `backend/.env`:
```env
PORT=5000
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
FRONTEND_URL=http://localhost:3000
```

Start the server:
```bash
npm run dev
```

Check it works: open `http://localhost:5000/api/health`.

### 4. Run the frontend
Open `frontend/js/config.js` and set your own values:
```js
const CONFIG = {
  API_URL: 'http://localhost:5000/api',
  SUPABASE_URL: 'your_supabase_project_url',
  SUPABASE_ANON_KEY: 'your_supabase_publishable_anon_key'
};
```

Serve the `frontend` folder with any static server, for example:
```bash
npx serve frontend -l 3000
```
Then open `http://localhost:3000`.

> ⚠️ **Never commit your `SUPABASE_SERVICE_ROLE_KEY`.** It must stay in `backend/.env`, which is already in `.gitignore`. Only the public anon/publishable key belongs in the frontend.

---

## 🔌 API Overview

| Base route | Purpose |
|---|---|
| `GET /api/health` | Health check |
| `GET /api/categories` | List categories |
| `/api/auth` | Authenticated user info |
| `/api/products` | Browse, create, update and delete products |
| `/api/cart` | Cart management |
| `/api/orders` | Place, list and cancel orders |
| `/api/reviews` | Create, update and view product reviews |
| `/api/seller` | Seller dashboard, products and orders |
| `/api/admin` | Admin dashboard, users, sellers, products and orders |

Protected routes require a Supabase access token (`Authorization: Bearer <token>`) and are limited by user role.

---

## 🧪 Demo Accounts

If you load the demo data, you can try the app with these accounts (password for all: `DemoPass123!`):

| Role | Email |
|---|---|
| Admin | `admin@demo.shopsphere.test` |
| Seller | `ali.electronics@demo.shopsphere.test` |
| Seller | `sana.fashion@demo.shopsphere.test` |
| Seller | `bilal.home@demo.shopsphere.test` |
| Customer | `ayesha.khan@demo.shopsphere.test` |
| Customer | `usman.tariq@demo.shopsphere.test` |

> These are demo-only accounts. Remove them before using the app with real data.

---

## ☁️ Deployment

- **Frontend:** deploy the `frontend` folder to Netlify (set it as the publish directory).
- **Backend:** deploy the `backend` folder to Render as a Node web service. Set the same environment variables as in `.env`, and set `FRONTEND_URL` to your Netlify URL so CORS allows requests from your site.

---

## 🗺️ Roadmap

- [ ] Online payment methods (Stripe, JazzCash, Easypaisa)
- [ ] Seller image upload (Supabase Storage)
- [ ] Order notifications by email / WhatsApp
- [ ] Wishlist and product comparison
- [ ] Multi-language support (English / Urdu)

---

## 🤝 Contributing

Contributions, issues and feature requests are welcome. Fork the repo, create a feature branch, and open a pull request.

---

## 👨‍💻 Author

**Muhammad Haseeb**

If you like this project, please give it a ⭐ on GitHub!
