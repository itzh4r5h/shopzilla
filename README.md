<div align="center">

# 🛍️ ShopZilla

### Many shops, one cart.

A multi-seller marketplace for independent shops in India. Buyers fill one cart from many shops and pay once, and each shop ships its own part of the order.

<br />

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router_8-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![MUI](https://img.shields.io/badge/MUI-007FFF?style=for-the-badge&logo=mui&logoColor=white)
<br />
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-0C2451?style=for-the-badge&logo=razorpay&logoColor=white)
![ImageKit](https://img.shields.io/badge/ImageKit-00BCD4?style=for-the-badge&logo=imagekit&logoColor=white)

<br />

[Setup guide](#-setup-guide) ·
[Features](#-features) ·
[Security](#%EF%B8%8F-security) ·
[Tech stack](#-tech-stack) ·
[Deployment](#-deploying-to-a-vps) ·
[API reference](#-api-reference)

</div>

<br />

---

## 📁 Project structure

```
shopzilla/
├── backend/     Express 5 REST API
│   ├── config/          env loading, mongodb connection, google oauth
│   ├── controllers/     auth, profile, address, cart, product, review, order,
│   │                    payment, seller, seller-admin (shared), admin, category
│   ├── email-templates/ verification link, password reset and email change codes, seller decision
│   ├── middlewares/     auth and roles, same-origin (csrf) check, rate limits, errors
│   ├── models/          user, seller, cart, order, payment, setting, rate limit
│   │   └── product/     category, product, variant, review
│   ├── routes/
│   ├── utils/           checkout expiry, earnings reports, image uploads, razorpay, email
│   └── validators/      joi schemas for every request body
│
└── frontend/    React 19 + Vite single page app
    ├── design-system/  design tokens (tokens.json) and the generator for src/css/tokens.css
    ├── public/brand/   logo and icons
    └── src/
        ├── api/        one axios client + a module per area
        ├── css/        tokens, theme and component styles
        ├── hooks/
        ├── lib/        formatting, validation, chart helpers
        ├── router/     routes, session, role guards
        ├── routes/     storefront, auth, account, seller hub, admin area
        ├── theme/      MUI theme
        └── ui/         shared components and the app layout
```

<br />

---

## 🚀 Setup guide

Follow the steps in order. When you finish, the app runs on **http://localhost:5173** and the API on **http://localhost:4000**.

<br />

### ✅ Step 1: Install the prerequisites

| Tool | Version | Why |
| :--- | :--- | :--- |
| **Node.js** | 20.19 or newer | runs the backend and the Vite dev server |
| **npm** | comes with Node | installs the packages |
| **MongoDB** | 6 or newer, or a free [Atlas](https://www.mongodb.com/atlas) cluster | the database |
| **Git** | any | clones the repo |

Check them with:

```bash
node -v
npm -v
```

<br />

### ✅ Step 2: Clone the repository

```bash
git clone https://github.com/itzh4r5h/shopzilla.git
cd shopzilla
```

<br />

### ✅ Step 3: Create the third-party accounts

Collect these keys first. All of them have a free tier.

| Service | What it's used for | Where to get the keys |
| :--- | :--- | :--- |
| **MongoDB Atlas** *(skip if local)* | database | Cluster → **Connect** → Drivers → copy the connection string |
| **ImageKit** | product images and profile pictures | Dashboard → **Developer options** → public key, private key and URL endpoint |
| **Resend** | verification links and one-time codes | **API Keys** → create a key, and **Domains** → verify your sending domain |
| **Razorpay** | payments | Dashboard in **Test mode** → **Account & Settings** → **API Keys** → generate |
| **Google Cloud** | sign in with Google | **APIs & Services** → **Credentials** → **OAuth client ID** (Web application) |

For the Google client, add this **Authorized redirect URI**. It goes through the Vite dev server, which forwards `/api` to the backend:

```
http://localhost:5173/api/v1/users/auth/google/callback
```

> [!NOTE]
> Emails are sent from `no-reply@shopzilla.itzh4r5h.com` (see `backend/utils/send-email.js`). If you use your own domain, verify it in Resend and change `EMAIL_DOMAIN` there.

<br />

### ✅ Step 4: Configure the backend

```bash
cd backend
npm install
```

Create **`backend/.env`** (`backend/.env.example` lists the same keys):

```env
# ── server ──────────────────────────────────────────────
NODE_ENV=development                  # development | production
PORT=4000                             # the Vite dev proxy expects 4000
FRONTEND_URL_DEV=http://localhost:5173
FRONTEND_URL_PROD=                    # e.g. https://your-domain.com, used when NODE_ENV=production

# ── database ────────────────────────────────────────────
MONGODB_URI=mongodb://127.0.0.1:27017/shopzilla

# ── auth ────────────────────────────────────────────────
JWT_SECRET=                           # long random string
JWT_EXPIRE=7d                         # session length for the token
COOKIE_EXPIRE=7                       # session length for the cookie, in days

# ── google sign in ──────────────────────────────────────
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5173/api/v1/users/auth/google/callback

# ── images (ImageKit) ───────────────────────────────────
IMAGE_KIT_PUBLIC_KEY=
IMAGE_KIT_PRIVATE_KEY=
IMAGE_KIT_URL_ENDPOINT=

# ── email (Resend) ──────────────────────────────────────
RESEND_API_KEY=

# ── payments (Razorpay) ─────────────────────────────────
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
```

Generate `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> [!TIP]
> Earnings reports count days in `Asia/Kolkata`. Set `REPORT_TIMEZONE` to use another time zone.

<br />

### ✅ Step 5: Start the backend

```bash
npm run dev
```

You should see `[mongodb] connected` and `[server] listening on http://localhost:4000`. If it exits immediately, a required variable is missing and the error message names it.

<br />

### ✅ Step 6: Start the frontend

Open a **second terminal**:

```bash
cd frontend
npm install
npm run dev
```

The frontend needs **no `.env`**. It calls the API on its own origin (`/api/v1`), and the Vite dev server forwards those requests to `http://localhost:4000`.

<br />

### ✅ Step 7: Make yourself an admin

There is no admin sign up. Create an account in the app, then set its role in MongoDB (Compass or `mongosh`):

```js
db.users.updateOne({ email: "you@example.com" }, { $set: { role: "admin" } })
```

<br />

### ✅ Step 8: Try it out

1. Open **http://localhost:5173**, **sign up** and open the link in the verification email to set your password.
2. As the admin, open **Admin** → **Categories** and create a category with a subcategory, its options (Size, Colour…) and specs.
3. In a private window, sign up a second account and **apply to sell** from the profile menu.
4. Approve the application in **Admin** → **Applications**.
5. As the seller, add a product with variants and images, then publish it.
6. As a buyer, add it to the cart and pay with a Razorpay [test card or test UPI ID](https://razorpay.com/docs/payments/payments/test-card-details/).
7. As the seller, move the order through its steps until it's **delivered**, then review the product as the buyer.

🎉 **You're all set.**

<br />

### 🧰 Scripts

| Where | Command | What it does |
| :--- | :--- | :--- |
| `backend/` | `npm run dev` | start with auto-reload (nodemon) |
| `backend/` | `npm start` | start for production |
| `frontend/` | `npm run dev` | Vite dev server with the `/api` proxy |
| `frontend/` | `npm run build` | production build into `frontend/dist` |
| `frontend/` | `npm run preview` | serve the production build locally |
| `frontend/` | `npm run lint` | run ESLint |
| `frontend/` | `npm run tokens` | regenerate `src/css/tokens.css` from `design-system/tokens.json` |

<br />

---

## ✨ Features

### 🔎 Shop
- **Category tree.** Top categories with subcategories, each with its own icon.
- **Search** by product name and brand, sorted by relevance, price, rating or newest.
- **Filters** by brand, price range, rating, stock, product options (Size, Colour…) and filterable specs (Material, RAM…).
- **Product page** with an option picker, photos that follow the picked colour, a specifications table, price with the crossed out MRP, stock and reviews.

### 🛒 Cart and checkout
- **One cart across shops.** Up to 50 items, up to 10 of each.
- **Buy now** for a single item, or check out the whole cart. Items that can't be bought right now are skipped and stay in the cart.
- **One payment, one order per shop.** Each shop's order ships free above ₹500, otherwise ₹79.
- **Stock is reserved for 30 minutes** while the buyer pays with Razorpay. Closing the payment window releases it right away.
- **Late payments are handled.** A payment that arrives after the reservation ran out takes the stock again, or is refunded in full if an item sold out.

### 📦 Orders and reviews
- **Order list and order page** with a status timeline: confirmed → processing → shipped → dispatched → out for delivery → delivered.
- **Verified reviews.** Only buyers whose order was delivered can rate and review a product, and they can edit or delete their review.
- **Rating breakdown** per product, with reviews sorted by newest, highest or lowest.

### 👤 Account
- Sign up with **email** or **Google**. Email accounts set their password from the verification link.
- **Forgot password** with a 6-digit emailed code.
- **Profile picture** upload with cropping, name change, and **change email** with a code sent to the new address.
- Google accounts can **create a password** later. Changing the password signs out every other session.
- **Up to 5 shipping addresses**, one of them the default.

### 🏪 Selling
- **Apply to sell** with a shop name, description, phone and pickup address. The decision arrives by email.
- **Seller hub:** overview, products, out-of-stock variants, orders and earnings.
- **Product editor:** options picked from the subcategory (up to 3), a variant for each combination with its own SKU, price, MRP and stock, product and variant specs, and up to 10 images grouped by colour.
- **Drafts and publishing.** A product needs an active variant and an image before it goes live, and can be archived later.
- **Fulfilment.** Orders move forward one step at a time.
- **Earnings** by year, month or day, after the platform's **10% commission**. Shipping stays with the seller.
- **Product limit** per seller, 10 by default.

### 🧑‍💼 Admin
- **Overview** of the platform's commission and sales, pending applications, users and live products, with a monthly commission chart.
- **Earnings** by year, month or day, for the whole platform or one seller.
- **Users:** search, filter by role, make a user a seller (or take selling away), and delete accounts with no open orders.
- **Seller applications:** approve, or reject with a reason.
- **Sellers:** each shop's products, earnings and its own product limit.
- **Categories:** subcategories with options, photo grouping and typed specs (text, number, yes/no, select, with units). Changes that would break existing products are refused.
- **Every product and order**, through the same screens sellers use, plus out-of-stock variants.
- **Settings:** the product limit for every seller.

<br />

---

## 🛡️ Security

| Area | What's in place |
| :--- | :--- |
| 🔑 **Passwords** | Hashed with **bcrypt**. Strong passwords are required: 8 to 20 characters with upper case, lower case, a number and a symbol. The password is only set from the verification link, so nobody can claim an email they don't own. |
| 🍪 **Sessions** | A JWT in an **httpOnly** cookie with `sameSite: lax` (and `secure` in production), so JavaScript can't read the token. |
| 🔄 **Session revocation** | Changing or resetting the password signs out every other session. |
| 🧱 **CSRF** | Requests that change something must come from the frontend's origin (`Origin` / `Referer` check), on top of the `lax` cookie. |
| ✉️ **Email verification** | Single-use links stored only as a **SHA-256 hash**, valid for 24 hours. Unverified accounts are deleted after 7 days. |
| 🔢 **One-time codes** | Reset and change-email codes are hashed, compared in **constant time**, expire after **10 minutes**, allow **5 attempts** and can be resent once a minute. Attempts are counted atomically, so parallel requests can't get extra guesses. |
| 🚫 **Brute-force lockout** | 5 wrong passwords lock **sign-in for 15 minutes**. A password reset unlocks it. |
| ⏱️ **Rate limiting** | **20 requests per 15 minutes** per IP on sign-up, sign-in, verify, resend, forgot and reset password, and change email. Counts live in MongoDB, so they survive restarts. Responses include `Retry-After`. |
| 🕵️ **No account probing** | Resend and forgot-password give the same answer whether the email exists or not. |
| 🌐 **Google sign in** | A single-use `state` cookie stops forged callbacks, and only emails Google has verified are accepted or linked. |
| 💳 **Payments** | Checkout signatures are verified with **HMAC-SHA256** in constant time. A payment is confirmed once, even if it's verified twice. |
| 📦 **Stock** | Stock is taken and released atomically, so two buyers can't buy the last item. |
| 👮 **Access control** | Buyer, seller and admin roles. Sellers only see their own products and orders. Admin URLs answer **404** to everyone else, so they look like they don't exist. |
| 🧾 **Input validation** | **Joi** schemas on every request body, with the same rules repeated in the frontend for instant feedback. |
| 🖼️ **Uploads** | png, jpeg and webp only, checked from the file's bytes, not its name. **1 MB** per image, 10 per product, file names cleaned, and development uploads kept apart from production ones. |
| 🌍 **CORS** | Only the frontend URL is allowed, with credentials. |
| 🔁 **Proxy aware** | In production the app trusts one proxy, so rate limits use the real client IP behind nginx. |
| 🤐 **Errors** | Unexpected errors are logged on the server and answered with a plain `internal server error`. |

<br />

---

## 🧱 Tech stack

<table>
<tr>
<td valign="top" width="50%">

### 🎨 Frontend

| | |
| :--- | :--- |
| **Framework** | React 19 |
| **Build tool** | Vite 7 |
| **Routing** | React Router 8 (data loaders, middleware) |
| **Styling** | Tailwind CSS v4 + design tokens |
| **Components** | MUI |
| **Icons** | Lucide |
| **Charts** | Chart.js |
| **Carousel** | Swiper |
| **HTTP** | Axios |
| **Payments** | Razorpay Checkout |
| **Toasts** | React Toastify |

</td>
<td valign="top" width="50%">

### ⚙️ Backend

| | |
| :--- | :--- |
| **Runtime** | Node.js |
| **Framework** | Express 5 |
| **Database** | MongoDB + Mongoose 8 |
| **Auth** | JSON Web Tokens + bcrypt |
| **Google sign in** | Passport (Google OAuth 2.0) |
| **Validation** | Joi + validator |
| **Uploads** | Multer → ImageKit |
| **Email** | Resend |
| **Payments** | Razorpay |
| **Rate limiting** | express-rate-limit (MongoDB store) |

</td>
</tr>
</table>

<br />

---

## 🌍 Deploying to a VPS

The frontend expects the API on the **same domain**, under `/api/v1`. Put nginx in front of both.

**1. Build the frontend on the server** and copy it to the folder nginx serves, `/var/www/shopzilla`:

```bash
# download the code to the server (once)
git clone https://github.com/itzh4r5h/shopzilla.git ~/shopzilla
cd ~/shopzilla/frontend

# install the exact versions in package-lock.json, after deleting any old node_modules
npm ci

# build the site into frontend/dist: plain HTML, CSS and JS files with hashed names
npm run build

# copy the build to the nginx folder; --delete removes files from earlier builds
sudo rsync -a --delete dist/ /var/www/shopzilla/
```

> [!NOTE]
> The slash after `dist/` matters: it copies what is inside `dist`, not the `dist` folder itself. `-a` keeps file times and permissions. `sudo` is needed because `/var/www` belongs to root.

To deploy a new version later, run `git pull` in `~/shopzilla`, then the last three commands again. Visitors get the new files on their next page load, because nginx tells browsers to check `index.html` every time (`no-cache` below).

**2. Run the backend** with `npm start`, using a process manager such as **pm2**, and production values in `.env`:

```env
NODE_ENV=production
PORT=4000
FRONTEND_URL_PROD=https://your-domain.com
GOOGLE_CALLBACK_URL=https://your-domain.com/api/v1/users/auth/google/callback
```

Add the same callback URL to the Google OAuth client, and switch Razorpay to live keys when you're ready.

**3. Configure nginx:**

```nginx
server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    http2 on;
    server_name your-domain.com;

    ssl_certificate     /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    root /var/www/shopzilla;
    index index.html;

    # compress text files: the JavaScript bundle shrinks to about a third
    gzip on;
    gzip_vary on;
    gzip_types text/css application/javascript application/json image/svg+xml application/xml;

    # product images are uploaded through the api, 10 images of 1 MB at most
    client_max_body_size 12m;

    location /api/ {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # built by the backend from the database, so new products appear without a deploy
    location = /sitemap.xml {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
    }

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
        try_files $uri =404;
    }

    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache";
    }
}
```

> [!TIP]
> Leave port 4000 closed in the firewall, because nginx reaches it on `127.0.0.1`. pm2 sends `SIGTERM` on restart, and the server finishes running requests before it stops.

<br />

---

## 📚 API reference

All routes are prefixed with **`/api/v1`**. Authentication uses the `token` cookie. Every response has the same shape:

```json
{ "data": {}, "message": "…", "isError": false }
```

<details>
<summary><b>🔐 Auth</b>: <code>/users</code></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/users/auth/google` | start sign in with Google |
| `GET` | `/users/auth/google/callback` | Google returns here, then redirects to the frontend |
| `POST` | `/users/signup` | `{ name, email }`, sends the verification link |
| `POST` | `/users/verify-email` | `{ token, password }`, verifies the email, sets the password and signs in |
| `POST` | `/users/verify-email/resend` | `{ email }` |
| `POST` | `/users/signin` | `{ email, password }` |
| `POST` | `/users/signout` | sign out |
| `POST` | `/users/password/forgot` | `{ email }`, emails a reset code |
| `PATCH` | `/users/password/reset` | `{ email, otp, password }` |

</details>

<details>
<summary><b>👤 Profile and addresses</b>: <code>/users</code></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/users/me` | the signed-in user |
| `PATCH` | `/users/name` | `{ name }` |
| `PATCH` | `/users/profile-pic` | upload the profile picture, multipart field `image` |
| `PATCH` | `/users/password` | `{ oldPassword, newPassword }` |
| `PATCH` | `/users/password/new` | `{ newPassword }`, for Google accounts without a password |
| `POST` | `/users/email/change` | `{ newEmail }`, sends a code to the new address |
| `PATCH` | `/users/email` | `{ otp }`, confirms the new email |
| `DELETE` | `/users/email/change` | cancel the change |
| `GET` `POST` | `/users/address` | list or add addresses (up to 5) |
| `GET` `PATCH` `DELETE` | `/users/address/:id` | one address |
| `PATCH` | `/users/address/:id/default` | make it the default |

</details>

<details>
<summary><b>🛒 Cart</b>: <code>/users/cart</code></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/users/cart` | the cart |
| `DELETE` | `/users/cart` | empty it |
| `POST` | `/users/cart/items` | `{ variantId, quantity }` |
| `PATCH` | `/users/cart/items/:variantId` | `{ quantity }` |
| `DELETE` | `/users/cart/items/:variantId` | remove it |

</details>

<details>
<summary><b>🔎 Catalog and reviews</b> <i>(public)</i></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/categories` | the category tree |
| `GET` | `/categories/:id` | one category with its options and specs |
| `GET` | `/products` | listing: `?q`, `?category`, `?subcategory`, `?brand`, `?minPrice`, `?maxPrice`, `?rating`, `?inStock`, `?option.<name>`, `?spec.<name>`, `?sort=newest\|price_asc\|price_desc\|rating`, `?page`, `?limit` |
| `GET` | `/products/filters` | the filter values for the current search |
| `GET` | `/products/:slug` | product page |
| `GET` | `/products/:id/reviews` | `?sort=newest\|highest\|lowest`, `?rating`, `?page` |
| `GET` | `/products/:id/reviews/me` | your review *(signed in)* |
| `PATCH` | `/products/:id/reviews` | `{ rating, comment }`, add or edit your review *(delivered buyers)* |
| `DELETE` | `/products/:id/reviews` | delete your review |
| `GET` | `/products/reviews/:orderId` | your reviews of an order's products |

</details>

<details>
<summary><b>📦 Orders and payments</b> <i>(signed in)</i></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `POST` | `/orders` | `{ addressId?, buyNow? }`, reserves the stock and creates the Razorpay order |
| `GET` | `/orders` | your paid orders, `?status`, `?page` |
| `GET` | `/orders/:id` | one order |
| `POST` | `/payments/verify` | Razorpay Checkout's success response, confirms the orders |
| `DELETE` | `/payments/:razorpayOrderId` | cancel an unpaid checkout and release the stock |

</details>

<details>
<summary><b>🏪 Seller</b>: <code>/sellers</code>, <code>/seller</code> <i>(seller, admin where noted)</i></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `POST` | `/sellers/apply` | apply to sell *(any signed-in user)* |
| `GET` | `/sellers/me` | your shop and its application status |
| `GET` | `/seller/earnings` | `?by=year\|month\|day`, `?year`, `?month` |
| `POST` | `/seller/products` | create a product (sellers only, within the product limit) |
| `GET` | `/seller/products` | your products, `?status`, `?inStock=false`, `?q` |
| `GET` | `/seller/products/stats` | product counts |
| `GET` `PATCH` `DELETE` | `/seller/products/:id` | one product |
| `PATCH` | `/seller/products/:id/status` | `draft`, `active` (publish) or `archived` |
| `POST` | `/seller/products/:id/images` | upload images, multipart field `images`, optional `optionValue` |
| `DELETE` | `/seller/products/:id/images/:fileId` | delete an image |
| `GET` `POST` | `/seller/products/:id/variants` | list or add variants |
| `PATCH` `DELETE` | `/seller/products/:id/variants/:variantId` | one variant |
| `PATCH` | `/seller/products/:id/variants/:variantId/stock` | change the stock |
| `GET` | `/seller/variants/out-of-stock` | variants with no stock |
| `GET` | `/seller/orders` | your orders |
| `GET` | `/seller/orders/stats` | order counts and sales |
| `GET` | `/seller/orders/:id` | one order |
| `PATCH` | `/seller/orders/:id/status` | `{ status }`, the next fulfilment step |

Admins use the order routes too, and see every shop's orders.

</details>

<details>
<summary><b>🧑‍💼 Admin</b>: <code>/admin</code> <i>(admin only, 404 for everyone else)</i></summary>

<br />

| Method | Route | Description |
| :--- | :--- | :--- |
| `GET` | `/admin/users` | `?role`, `?search`, `?page` |
| `GET` | `/admin/users/total` | user count |
| `DELETE` | `/admin/users/:id` | delete a user with no open orders |
| `PATCH` | `/admin/users/:id/role` | `{ role: "user" \| "seller" }` |
| `GET` | `/admin/sellers` | approved shops, `?search` |
| `GET` | `/admin/sellers/:id/earnings` | a seller's earnings |
| `PATCH` | `/admin/sellers/:id/product-limit` | `{ maxProducts: number \| null }` |
| `GET` | `/admin/seller-applications` | `?status=pending\|approved\|rejected` (pending by default) |
| `GET` `PATCH` | `/admin/seller-applications/:id` | view, or `{ status, reason? }` to approve or reject |
| `GET` `POST` | `/admin/categories` | every category, or create a top category |
| `PATCH` `DELETE` | `/admin/categories/:id` | update, or delete an unused category |
| `POST` | `/admin/categories/:id/subcategories` | add a subcategory |
| `*` | `/admin/products/...` | the same product, image and variant routes as `/seller/products`, for every product (no create) |
| `GET` | `/admin/variants/out-of-stock` | every variant with no stock |
| `GET` | `/admin/earnings` | sales, commission and seller earnings, `?by`, `?year`, `?month` |
| `GET` `PATCH` | `/admin/settings` | `{ maxProductsPerSeller }` |

</details>

<br />

---

<div align="center">

Made with ❤️ by **Harsh**

</div>
