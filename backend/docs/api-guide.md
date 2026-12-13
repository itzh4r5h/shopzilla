# ShopZilla API guide (for the frontend)

Everything the backend exposes as of commit `be23860` on `main`: every endpoint, who can call it, what to send, and what comes back.

---

## 1. Basics

### Base URL and origin

| | Frontend | API base URL |
|---|---|---|
| Production | `https://shopzilla.itzh4r5h.com` | `/api/v1`: same origin, nginx forwards `/api` to the backend |
| Development | `FRONTEND_URL_DEV` from the backend `.env` (e.g. `http://localhost:5173`) | `http://localhost:4000/api/v1` |

- Send every request **with credentials**, e.g. axios `withCredentials: true`. The session is an httpOnly cookie named `token`. JavaScript can't read it and doesn't need to.
- Send JSON bodies (`Content-Type: application/json`). Image uploads are the only exception: they use `multipart/form-data`.
- **CSRF guard:** every POST, PUT, PATCH and DELETE must come from the frontend's origin. The browser sets the `Origin` header automatically. A request whose origin isn't `FRONTEND_URL` gets **403** "request blocked: it didn't come from the shopzilla site". Never call the API from a different origin or port than `FRONTEND_URL` in the backend's env.

### Response shape (always)

```json
{ "data": <object | null>, "message": <string | null>, "isError": <boolean> }
```

- Success: `isError: false` and `data` holds the payload. `message` is set on writes and is meant to be shown to the user.
- Error: `isError: true`, `data: null`, and `message` is a human-readable reason that can be shown as-is.

### Status codes to handle

| Code | Meaning | What the frontend should do |
|---|---|---|
| 400 | Validation or business rule failed | Show `message` |
| 401 | Not signed in, session expired, or password changed elsewhere | Send the user to sign in |
| 403 | Signed in but not allowed (wrong role, or unverified email on sign-in), or blocked by the CSRF guard | Show `message` |
| 404 | Not found. Admin URLs also return 404 `"invalid url"` to non-admins | Show a not-found state |
| 409 | Conflict: already exists, changed at the same time, payment raced | Show `message`; for "changed at the same time" let the user retry |
| 429 | Too many attempts. A `Retry-After` header holds the seconds to wait | Show `message`, disable the button until the time passes |
| 500 / 502 | Server or upstream (ImageKit, Razorpay, email) failure | Show `message`, allow retry |

### Pagination

List endpoints take `?page` (from 1) and `?limit` (default 20 unless stated, max 50). Every list returns the page info in **one shape**:

```json
data: { "<items>": [...], "pagination": { "page", "limit", "total", "totalPages" } }
```

Below, `pagination` always means this object.

### IDs and money

- All `_id` values are 24-character hex strings (MongoDB ObjectIds).
- A **seller is identified by their user id** everywhere: products, orders, `/admin/sellers/:id`. The exception is seller *applications*, which have their own id.
- Money is in rupees as numbers with up to 2 decimals, except Razorpay's `amount`, which is in **paise**.

### Roles

`user`, `seller`, `admin`. The role is in `data.user.role` from `GET /users/me`.

---

## 2. Auth (`/users/...`)

Logged-out auth routes share a limit of **20 requests per 15 minutes per IP** (429 after that).

### Password rules (used whenever a password is set)

8–20 characters, with at least one uppercase letter, one lowercase letter, one digit and one of `!@#$%^&*`. Only those characters are allowed.

### The user object

Returned by sign-in, `/users/me` and similar. Private fields are already removed:

```json
{
  "user": {
    "_id": "...", "name": "...", "email": "...", "role": "user|seller|admin",
    "profilePic": { "url": "...", "fileId": "..." },
    "isVerified": true,
    "shippingAddress": [ /* see Addresses */ ],
    "orderedProducts": ["<productId>", "..."],
    "createdAt": "...", "updatedAt": "..."
  },
  "isPasswordExists": true
}
```

`isPasswordExists: false` means the account was created with Google and has no password yet. Offer "create password" (`PATCH /users/password/new`) instead of "change password".

### Endpoints

| Method & path | Auth | Body | Success response |
|---|---|---|---|
| `POST /users/signup` | – | `{ name (3–50), email, password }` | 201 `{ email, retryAfter: 60 }`. **No login yet**: a verification link is emailed |
| `POST /users/verify-email` | – | `{ token, password }` | 200 the user object. **Logs the user in** (sets the cookie) |
| `POST /users/verify-email/resend` | – | `{ email }` | 200 `{ email, retryAfter: 60 }` (same answer whether or not the account exists) |
| `POST /users/signin` | – | `{ email, password }` | 200 the user object, cookie set |
| `POST /users/signout` | – | – | 200, cookie cleared |
| `POST /users/password/forgot` | – | `{ email }` | 200 `{ email, retryAfter: 60 }`. Emails a 6-digit OTP |
| `PATCH /users/password/reset` | – | `{ email, otp, password }` | 200 "password reset, please sign in" (no login; every session is signed out) |
| `GET /users/auth/google` | – | **full-page navigation**, not XHR | redirects to Google |

#### Email verification flow (important)

1. Signup emails a link to `${FRONTEND_URL}/verify-email?token=<64 hex chars>`. It is valid for **24 hours**.
2. The frontend `/verify-email` page reads `token` from the URL **and asks the user to set their password** (with confirmation), then sends `POST /users/verify-email { token, password }`.
3. That password **replaces** the one typed at signup. This is a security fix: someone else could have signed up with this email first. The user is then logged in.
4. The email also links to `${FRONTEND_URL}/verify-email/resend`. That page asks for the email and calls the resend endpoint.

Errors to expect:
- 400 "verification link is invalid or expired"
- 409 on signup: "account already exists, please sign in" (verified account) or "...not verified, open the link in your email (or request a new one) to verify it and set your password"

Unverified accounts are deleted after 7 days.

#### Sign-in errors

- 401 "invalid credentials"
- 403 "email not verified..." when the password was right but the email isn't verified: offer resend
- 400 "this account uses google, please sign in with google"
- 429 "too many failed attempts, try again in N minutes": 5 wrong passwords lock the account for 15 minutes; `Retry-After` is set

#### Cooldowns and OTPs

- Any "email sent" response includes `retryAfter` (seconds, 60). Another email can't be requested before then (429 "please wait N seconds...").
- OTPs are 6 digits, valid for **10 minutes**, and allow **5 wrong tries**. After that: "too many wrong attempts, request a new otp".
- Wrong OTP: 400 "invalid otp, N attempts left".

#### Google sign-in

- Make it a link or `window.location` to `/api/v1/users/auth/google`.
- After Google, the backend redirects the browser to:
  - `${FRONTEND_URL}/profile/?google_user=true` on success (cookie set)
  - `${FRONTEND_URL}/signin?error=google_email_not_verified` when Google says the email isn't verified
  - `${FRONTEND_URL}/signin` on any other failure (cancelled, expired or forged attempt)
- The frontend should read `?error=` on `/signin` and show a message.

---

## 3. Profile (`/users/...`, signed in)

| Method & path | Body | Success `data` |
|---|---|---|
| `GET /users/me` | – | the user object (`user`, `isPasswordExists`) |
| `PATCH /users/name` | `{ name }` | `{ user }` |
| `POST /users/email/change` | `{ newEmail }` | `{ email, retryAfter }`. A 6-digit OTP goes to the **new** email |
| `PATCH /users/email` | `{ otp }` | `{ user }`. Email changed |
| `DELETE /users/email/change` | – | message only (cancels a pending change) |
| `PATCH /users/profile-pic` | multipart, field **`image`** | the user object |
| `PATCH /users/password` | `{ oldPassword, newPassword }` | the user object, **new cookie set**; every other session is signed out |
| `PATCH /users/password/new` | `{ newPassword }` (Google accounts without a password only) | the user object, new cookie set |

### Image rules (profile picture and product images)

- PNG, JPEG or WebP only, checked from the file's content, not its name.
- **At most 1 MB per image.**
- Errors: 400 "only png, jpeg and webp images are allowed", 400 "an image can be at most 1 MB".

Validate size and type on the client too, before uploading.

---

## 4. Addresses (`/users/address`, signed in)

**Address body** (all required, all strings):

```json
{ "address": "≤255", "city": "≤85", "state": "≤85", "country": "≤85", "pinCode": "6 digits", "mobileNumber": "10 digits" }
```

Send `pinCode` and `mobileNumber` as **strings**.

An **address object** is the body above plus `_id` and `isDefault`.

| Method & path | Body | Success `data` |
|---|---|---|
| `GET /users/address` | – | `{ addresses: [...] }` |
| `POST /users/address` | address | 201 `{ address }`. The first address becomes the default. Max **5** addresses |
| `GET /users/address/:id` | – | `{ address }` |
| `PATCH /users/address/:id` | full address (every field) | `{ address }` |
| `PATCH /users/address/:id/default` | – | `{ addresses }` |
| `DELETE /users/address/:id` | – | `{ addresses }`. If the default was deleted, the first remaining address becomes default |

---

## 5. Cart (`/users/cart`, signed in)

A cart item is one **variant** (the exact thing bought: e.g. Red / M) with a quantity. Prices and stock are always live.

| Method & path | Body | Success `data` |
|---|---|---|
| `GET /users/cart` | – | `{ cart }` |
| `POST /users/cart/items` | `{ variantId, quantity? (default 1) }` | `{ cart }`. Adds to the quantity if the item is already in the cart |
| `PATCH /users/cart/items/:variantId` | `{ quantity }` | `{ cart }` |
| `DELETE /users/cart/items/:variantId` | – | `{ cart }` |
| `DELETE /users/cart` | – | `{ cart }` (emptied) |

Every cart endpoint returns the whole cart:

```json
{
  "cart": {
    "items": [{
      "variant": "<variantId>",
      "product": { "_id": "...", "name": "...", "slug": "...", "brand": "..." },
      "optionValues": [{ "name": "Color", "value": "Red" }],
      "sku": "...", "image": "<url|null>",
      "price": 499, "mrp": 799, "stock": 12, "quantity": 2, "lineTotal": 998,
      "available": true, "message": null, "addedAt": "..."
    }],
    "summary": { "itemsCount": 1, "totalQuantity": 2, "subtotal": 998, "mrpTotal": 1598, "savings": 600 }
  }
}
```

- `available: false` items, with `message` such as "out of stock" or "only 3 left in stock", stay in the cart but are **not counted in `summary`** and are skipped at checkout. Show them greyed out with the message.
- Limits: at most **10** of one item, **50** different items.
- A seller can't add their own product.

---

## 6. Catalog (public)

### Categories

- `GET /categories` returns `{ categories: [top category with subcategories: [...]] }`. Only active categories are included.
- `GET /categories/:id` returns `{ category }`. A top category includes `subcategories`; a subcategory includes `options` and `specs`.

Category object:

```json
{ "_id", "name", "slug", "icon", "parent": null | "<id>", "isActive",
  "options": [{ "name": "Size", "values": ["S","M","L"] }],
  "specs": [{ "name": "Material", "type": "text|number|boolean|select", "values": [], "unit": "GB (number specs only)", "required": false, "filterable": true }] }
```

- `options` lists what buyers choose between; each combination is a variant. Empty `values` means free text.
- `specs` lists what sellers fill in; `filterable` specs appear as filters.

### Product listing: `GET /products`

Response:

```json
{ "products": [card], "pagination": { "page", "limit", "total", "totalPages" } }
```

Product **card**:

```json
{ "_id", "name", "slug", "brand", "priceRange": { "min", "max" }, "inStock", "rating": { "average", "count" }, "createdAt", "image": "<url|null>" }
```

Query parameters, all optional:

| Param | Example | Meaning |
|---|---|---|
| `q` | `q=running shoes` | text search (sorted by relevance unless `sort` is given) |
| `category`, `subcategory` | ids | |
| `brand` | `brand=Nike,Puma` | any of these brands |
| `minPrice`, `maxPrice` | | price range |
| `inStock` | `true` | only in stock |
| `rating` | `4` | average rating of at least this |
| `spec.<Name>` | `spec.Material=Cotton,Polyester` | any of these values; one param per spec |
| `option.<Name>` | `option.Size=M,L` | has an in-stock variant with these values |
| `sort` | `price_asc`, `price_desc`, `rating`, `newest` (default) | |
| `page`, `limit` | | |

### Filter options: `GET /products/filters`

Takes the same `q`, `category` and `subcategory` params. Response:

```json
{ "filters": {
  "brands": [{ "value": "Nike", "count": 4 }],
  "price": { "min": 199, "max": 4999 },
  "specs": [{ "name", "type", "unit", "values": [{ "value", "count" }] }],
  "options": [{ "name": "Size", "values": [{ "value": "M", "count": 3 }] }]
} }
```

`specs` and `options` are filled only when `subcategory` is given.

### Product page: `GET /products/:slug`

```json
{
  "product": { "_id", "name", "slug", "description", "brand",
    "category": { "_id", "name", "slug" }, "subcategory": { "_id", "name", "slug", "specs" },
    "seller": { "_id", "name" },
    "options": [{ "name": "Color", "values": ["Red","Blue"] }],
    "specs": [{ "name": "Material", "value": "Cotton" }],
    "media": [{ "optionValue": null | "Red", "images": [{ "url", "fileId" }] }],
    "priceRange", "inStock", "rating", "status": "active", "createdAt" },
  "variants": [{ "_id", "optionValues": [{ "name", "value" }], "sku", "price", "mrp", "stock" }],
  "shop": { "shopName", "shopSlug", "address": { "city", "state" } }
}
```

- Only active variants are included, cheapest first.
- **Images:** `media` groups images by the value of the **first** option (usually Color). `optionValue: null` holds the general images. When the user picks a color, show that group's images; otherwise show the general ones.
- Find the selected variant by matching every option the user picked against `optionValues`.

### Reviews

| Method & path | Auth | Body / query | Success `data` |
|---|---|---|---|
| `GET /products/:id/reviews` | – | `?sort=newest\|highest\|lowest`, `?rating=1..5`, page/limit (default 10) | `{ reviews: [{ _id, user: { _id, name, profilePic: { url } }, rating, comment, createdAt, updatedAt }], rating: { average, count, breakdown: { "1": n, ..., "5": n } }, pagination }` |
| `GET /products/:id/reviews/me` | signed in | – | `{ review }` or `{ review: null }` |
| `PATCH /products/:id/reviews` | signed in | `{ rating (1–5 integer), comment? (≤2000) }` | 201 or 200 `{ review }` (creates or updates) |
| `DELETE /products/:id/reviews` | signed in | – | message |
| `GET /products/reviews/:orderId` | signed in | – | `{ orderedProductReviews: [{ productId, isReviewed, review \| null }] }`, one entry per order item, for "rate / edit review" buttons |

A product can only be reviewed after it was **delivered** to that user (`user.orderedProducts`). A seller can't review their own product (403).

`:id` here is the product **id**, not the slug.

---

## 7. Checkout and payment (signed in)

### Place an order: `POST /orders`

```json
{ "addressId": "<optional, default address if omitted>",
  "buyNow": { "variantId": "...", "quantity": 1 } }
```

- Without `buyNow` the whole cart is checked out. Unavailable cart items are skipped and listed in `skipped`.
- With `buyNow` only that item is bought, and an unavailable item is an error.
- The order is **split per seller**: one order per shop. Each order ships free when its items total more than ₹500; otherwise shipping is ₹79.
- Stock is **reserved for 30 minutes** until payment.

Response 201:

```json
{
  "payment": { "razorpayOrderId": "order_...", "amount": 107800, "currency": "INR", "keyId": "rzp_...", "expiresAt": "..." },
  "orders": [{ "_id", "shopName", "items": [ ... ], "itemsPrice", "shippingPrice", "totalPrice" }],
  "total": 1078,
  "skipped": [{ "variant", "name", "reason" }]
}
```

Errors:
- 400 "add a shipping address first" or "your cart is empty"
- 400 "none of the items in your cart can be bought right now"
- 409 "... just sold out in that quantity ..."
- 502 "couldn't start the payment, please try again"

### Pay with Razorpay Checkout

Open Razorpay with:
- `key: payment.keyId`, `amount: payment.amount`, `currency: payment.currency`, `order_id: payment.razorpayOrderId`
- `prefill` from the user if you like

Then:
- **On success** (`handler(response)`): call `POST /payments/verify` with Razorpay's response as-is:
  ```json
  { "razorpay_order_id", "razorpay_payment_id", "razorpay_signature" }
  ```
  200 "payment successful, your order is confirmed", with `data: { orders: ["<orderId>", ...] }`. Then go to the order page and refresh the cart: paid cart items are removed from the cart.
- **On dismiss** (`modal.ondismiss`): call `DELETE /payments/:razorpayOrderId` to release the reserved stock straight away.
  - 400 "this order is already paid" means it went through: treat it as success.
  - 400 "this checkout is already closed" means it expired or was already cancelled.

Rare 409s from verify:
- The payment arrived after the 30 minutes and an item had sold out. The message says the amount is being refunded. Show it.
- "this payment was already refunded"

### My orders

| Method & path | Query | Success `data` |
|---|---|---|
| `GET /orders` | `?status=`, page/limit (default 10) | `{ orders: [{ _id, seller, shopName, items: [{ name, image, quantity }], totalPrice, status, isPaid, createdAt }], pagination }`. Paid orders only |
| `GET /orders/:id` | – | `{ order }` (full order, below) |

Full order:

```json
{ "_id", "user", "seller", "shopName", "payment",
  "items": [{ "variant", "product", "name", "slug", "optionValues", "sku", "image", "price", "mrp", "quantity", "commission" }],
  "shippingAddress": { "name", "address", "city", "state", "country", "pinCode", "mobileNumber" },
  "itemsPrice", "shippingPrice", "totalPrice", "commission", "sellerEarnings",
  "status", "isPaid", "statusHistory": [{ "status", "at" }], "cancelReason", "createdAt", "updatedAt" }
```

**Order statuses**, in order: `confirmed` → `processing` → `shipped` → `dispatched` → `out for delivery` → `delivered`. There is also `cancelled`. `pending` only exists before payment and never appears in these lists.

Use `statusHistory` for a tracking timeline. The items keep their own copies of name, price and image, so old orders don't change when a product does.

---

## 8. Becoming a seller

| Method & path | Auth | Body | Success `data` |
|---|---|---|---|
| `POST /sellers/apply` | signed in, role `user` | see below | 201 `{ seller }` "application sent, we'll email you once an admin reviews it" |
| `GET /sellers/me` | signed in | – | `{ seller }` or `{ seller: null }` |

Application body:

```json
{ "shopName": "3–60, must contain letters/digits", "description": "20–1000",
  "phone": "10 digits", "address": { "address", "city", "state", "country", "pinCode": "6 digits" } }
```

The seller (shop) object contains `{ _id, user, shopName, shopSlug, description, address, phone, status: "pending|approved|rejected", rejectionReason, reviewedAt, maxProducts, createdAt }`.

- A **rejected** application can be edited and sent again with the same endpoint.
- Errors: 409 "your application is already under review", 409 "this shop name is already taken", 400 "you are already a seller".
- Once approved, the user's role becomes `seller`. Re-fetch `/users/me`.

---

## 9. Seller dashboard (role `seller`; admins also allowed on these URLs, except creating a product)

### Products: `/seller/products`

A seller only sees and changes **their own** products.

| Method & path | Body / query | Success `data` |
|---|---|---|
| `POST /seller/products` | product body (below). **Sellers only**: an admin gets 403 `role "admin" is not authorized` | 201 `{ product }`, created as **draft** |
| `GET /seller/products` | `?status=draft\|active\|archived`, `?inStock=true\|false` (false = out of stock), `?q`, page/limit | `{ products: [card + status, seller], pagination }` |
| `GET /seller/products/stats` | – | `{ products: { draft, active, archived, total }, variants: { total, inStock, outOfStock } }` |
| `GET /seller/products/:id` | – | `{ product, variants }` (all variants, including inactive) |
| `PATCH /seller/products/:id` | any product fields (at least one) | `{ product }` |
| `PATCH /seller/products/:id/status` | `{ status: "draft" \| "active" \| "archived" }` | `{ product }` |
| `DELETE /seller/products/:id` | – | message (deletes its variants, reviews and images) |

Product body:

```json
{ "name": "2–150", "description": "10–10000", "brand": "≤50",
  "category": "<top category id>", "subcategory": "<its subcategory id>",
  "options": [{ "name": "Color", "values": ["Red","Blue"] }],
  "specs": [{ "name": "Material", "value": "Cotton" }] }
```

- `options` and `specs` must follow the chosen subcategory's definitions: option names from its `options`, spec values of the right type, and every `required` spec filled. Up to 3 options.
- Once variants exist, options can only **gain values**: no renaming, reordering or removing, and no removing a value a variant uses.

**Product limit:**
- A seller can have at most **10 products** by default, counting drafts and archived ones.
- An admin can change the limit for everyone or for one seller.
- Over the limit, create returns 403 "you can have at most N products, delete one or ask an admin for a higher limit".

**Publishing** (`status: "active"`) needs at least one **active variant** and at least one **image**. Otherwise 400 with the reason.

### Product images

| Method & path | Body | Success `data` |
|---|---|---|
| `POST /seller/products/:id/images` | multipart: field **`images`** (1–10 files), optional text field `optionValue` | 201 `{ media }` |
| `DELETE /seller/products/:id/images/:fileId` | – | `{ media }` |

- `optionValue` must be a value of the product's **first** option (e.g. `Red`). Leave it empty for general images.
- **At most 10 images per product in total**, across all groups, and 1 MB each.
- Upload errors: 400 "a product can have at most 10 images, you can add N more" / "delete one to add another", or 409 "the product's images changed at the same time, please try again".
- Deleting the last image of an active product: 400, unpublish first.

### Variants

| Method & path | Body | Success `data` |
|---|---|---|
| `GET /seller/products/:id/variants` | – | `{ variants }` |
| `POST /seller/products/:id/variants` | `{ optionValues: [{ name, value }], price, mrp?, stock?, sku?, isActive? }` | 201 `{ variant }` |
| `PATCH /seller/products/:id/variants/:variantId` | any of those fields | `{ variant }` |
| `PATCH /seller/products/:id/variants/:variantId/stock` | `{ stock }` (integer ≥ 0, the new total) | `{ variant }` |
| `DELETE /seller/products/:id/variants/:variantId` | – | message |
| `GET /seller/variants/out-of-stock` | page/limit | `{ variants: [variant + product: { name, slug, status }], pagination }` |

Variant rules:
- Exactly one value per product option.
- `mrp ≥ price`.
- `sku` is generated if not given.
- 409 "a variant with these options already exists".
- An active product must keep at least one active variant.

Variant object:

```json
{ "_id", "product", "seller", "optionValues", "optionKey", "sku", "price", "mrp", "stock", "isActive", "createdAt", "updatedAt" }
```

### Orders to fulfil: `/seller/orders`

| Method & path | Body / query | Success `data` |
|---|---|---|
| `GET /seller/orders` | `?status=`, page/limit | `{ orders: [list fields + user: { name }, shippingAddress: { city }], pagination }` |
| `GET /seller/orders/stats` | – | `{ totalOrders, byStatus: { confirmed, processing, ..., cancelled }, sales }` |
| `GET /seller/orders/:id` | – | `{ order }` (full order, with `user: { name, email }`) |
| `PATCH /seller/orders/:id/status` | `{ status }`: one of `processing`, `shipped`, `dispatched`, `out for delivery`, `delivered` | `{ order }` |

- Status moves **one step forward at a time**. Otherwise 400 "the order must be X first" or "an order's status can't go back".
- 409 "this order was just updated, reload it and try again".

### Earnings: `GET /seller/earnings` (role `seller` only)

| Query | Default | Meaning |
|---|---|---|
| `by=year` | | one row per year that has sales |
| `by=month&year=2026` | `by=month`, the current year | 12 rows |
| `by=day&year=2026&month=12` | the current month | one row per day of that month |

Response:

```json
{ "commissionPercent": 10, "by": "month", "year": 2026, "month": 12,
  "total": { "orders", "sales", "commission", "sellerEarnings" },
  "periods": [{ "month": 1, "orders", "sales", "commission", "sellerEarnings" }, ...] }
```

- `sales` is what buyers paid.
- `commission` is the platform's 10% of every product sold.
- `sellerEarnings` = `sales - commission`. The seller keeps the shipping fee.

Days are counted in India time. `year` is left out when `by=year`; `month` is only present when `by=day`. Each period row is keyed by `year`, `month` or `day` to match `by`.

---

## 10. Admin (`/admin/...`, role `admin` only)

Anyone who isn't a signed-in admin gets **404 "invalid url"** on every admin URL. Only show admin UI when `user.role === "admin"`.

### Users

| Method & path | Body / query | Success `data` |
|---|---|---|
| `GET /admin/users` | `?role=user\|seller\|admin`, `?search` (name or email), page/limit (default 10) | `{ users: [{ _id, name, email, role, profilePic, createdAt }], pagination }` |
| `GET /admin/users/total` | – | `{ totalUsers }` |
| `DELETE /admin/users/:id` | – | message |
| `PATCH /admin/users/:id/role` | `{ role: "user" \| "seller" }` | `{ user: { _id, name, email, role } }` |

Deleting a user:
- removes their cart, shop, products and reviews; past orders are kept
- 409 if they have orders that aren't delivered yet
- 403 for admin accounts

Changing a role:
- **user → seller** needs a shop application (any status), which gets approved; otherwise 409 "they have to apply to become a seller first".
- **seller → user** archives their live products and needs no undelivered orders (409 otherwise).
- An admin's role can't be changed (403).

### Sellers (`:id` = the seller's **user id**)

| Method & path | Body / query | Success `data` |
|---|---|---|
| `GET /admin/sellers` | `?search` (shop name), page/limit | `{ sellers: [shop + user: { _id, name, email, profilePic }, products (count), productLimit, earnings: { orders, sales, commission, sellerEarnings }], pagination }`. Approved shops only |
| `GET /admin/sellers/:id/earnings` | same query as `/seller/earnings` | same shape as `/seller/earnings` |
| `PATCH /admin/sellers/:id/product-limit` | `{ maxProducts: number \| null }` (null = use the platform limit) | `{ seller: { user, shopName, maxProducts }, productLimit }` |

### Seller applications (`:id` = the **application id**)

| Method & path | Body / query | Success `data` |
|---|---|---|
| `GET /admin/seller-applications` | `?status=pending\|approved\|rejected` (default pending, oldest first), page/limit | `{ sellers: [shop + user: { name, email }], pagination }` |
| `GET /admin/seller-applications/:id` | – | `{ seller }` (with `user` and `reviewedBy: { name }`) |
| `PATCH /admin/seller-applications/:id` | `{ status: "approved" }` or `{ status: "rejected", reason: "5–500 chars" }` | `{ seller }`. The applicant is emailed |

An application can only be decided while it's pending (409 otherwise).

### Products (every seller's)

`/admin/products` has exactly the same endpoints, bodies and responses as `/seller/products` in section 9, **except there is no POST (create)**. Admins can't create products anywhere; they only edit, archive and delete them:
- list, stats, one product, edit, status (publish, archive or draft), delete
- images
- variants

On top of that:
- `GET /admin/products?seller=<user id>` filters by seller. Combine it with `status` and `inStock`.
- `GET /admin/variants/out-of-stock` is the same as the seller version, across all sellers.

### Categories

| Method & path | Body | Success `data` |
|---|---|---|
| `GET /admin/categories` | – | `{ categories }`: the tree, **including inactive** |
| `POST /admin/categories` | `{ name (2–50), icon (≤30) }` | 201 `{ category }` |
| `POST /admin/categories/:id/subcategories` | `{ name, icon, options?: [{ name, values? }], specs?: [{ name, type?, values?, unit?, required?, filterable? }] }`. `unit` is allowed only when `type` is `number` (400 "unit is only allowed for number specs" otherwise) | 201 `{ category }` |
| `PATCH /admin/categories/:id` | top category: `{ name?, icon?, isActive? }`; subcategory: also `options?`, `specs?` | `{ category }` |
| `DELETE /admin/categories/:id` | – | message |

- A change that would break existing products returns 409 with the reasons, e.g. removing an option or value that products use.
- Delete only works on empty categories. Otherwise deactivate them with `isActive: false`.

### Earnings and settings

| Method & path | Body / query | Success `data` |
|---|---|---|
| `GET /admin/earnings` | `?by`, `?year`, `?month` (as in `/seller/earnings`) | same shape, for the whole platform. **`commission` is the admin's income** |
| `GET /admin/settings` | – | `{ settings: { maxProductsPerSeller, ... } }` |
| `PATCH /admin/settings` | `{ maxProductsPerSeller }` (integer ≥ 0) | `{ settings }` |

---

## 11. Changes from the old API

The current frontend still uses older paths, so these will matter:

- Admin endpoints all live under `/api/v1/admin/...`:
  - seller applications: `/admin/sellers` → `/admin/seller-applications`
  - `/admin/sellers` now lists approved sellers
- The old revenue routes `/payments/years` and `/payments/revenue/*` are gone; use `/admin/earnings`.
- `POST /users/verify-email` now **requires `password`**.
- Product images: the limit is 10 per product in total, 1 MB each.
- The cookie is `SameSite=Lax` and the frontend must call the API from its own origin (section 1).
- **Every list now returns `pagination: { page, limit, total, totalPages }`.** `GET /products`, `/seller/products` (and `/admin/products`), `/seller/variants/out-of-stock` (and the admin one), `/admin/users` and `/admin/sellers` used to put `page`, `limit`, `total`, `totalPages` directly in `data`; read them from `data.pagination` instead.
- A spec's `unit` is only accepted when its `type` is `number`. Hide the unit field for other types, and drop `unit` from a spec when its type changes away from `number`, or the save fails with 400.
- **Admins can no longer create products.** `POST /seller/products` is for sellers only (403 for admins). Hide any "new product" button in the admin area.
