# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

ShopZilla serves two primary audiences, and they count equally:

- **Buyers in India** shopping on a phone or a laptop. They browse by category, filter by brand, price, rating and product options, put items from different shops in one cart, and pay once in INR through Razorpay. Then they track each order and review what they received.
- **Independent sellers** running a small shop. They apply to sell, and after an admin approves the shop they list products (up to the platform limit, currently 10 per seller), manage variants, images and stock, and move each order through its fulfilment steps.

There is also a secondary audience: **admins** who approve seller applications, manage the category tree, users, products, stock and platform settings, and watch earnings.

## Product Purpose

A real multi-seller marketplace for independent shops in India: many shops, one cart. Buyers get one checkout and one payment across shops; sellers get a storefront without building one. Success means real sellers are listing and fulfilling orders, and buyers complete checkout and come back to review.

## Positioning

One cart and one payment across many independent shops. The order is split per shop at checkout, and each shop fulfils and tracks its own order. Reviews come only from buyers whose order was delivered.

## Operating Context

- Buyers: storefront (home, product list with filters, product page), cart, checkout with the Razorpay popup, orders with a status timeline, profile with up to 5 addresses.
- Sellers: apply-to-sell flow, then the seller hub (overview, products and the product editor, orders, earnings).
- Admins: admin area (overview, users, sellers, applications, products, out-of-stock, categories, settings).
- Email is used for verification, password reset OTPs and the email-change OTP. Google sign-in is available.

## Capabilities and Constraints

- Order statuses in order: confirmed, processing, shipped, dispatched, out for delivery, delivered; also cancelled. Sellers advance one step at a time.
- Shipping: free when a shop order totals more than ₹500, otherwise ₹79 per shop order.
- Payment: Razorpay only. An unpaid checkout releases the reserved stock when cancelled.
- Products: categories two levels deep; subcategories define product options (up to 3) and specs; a product needs at least one active variant and one image to publish. Images: max 1 MB each, 10 per product.
- Sellers: maximum products per seller is an admin setting (currently 10).
- Roles: user (buyer), seller, admin.
- Currency INR, language English. Deployed on the owner's VPS behind nginx, frontend and `/api` on one origin.
- Stack (existing): React 19 with React Router data mode, Vite, Tailwind v4, MUI, Lucide; Express + MongoDB backend (`backend/docs/api-guide.md` is the API contract).

## Brand Commitments

- Name: ShopZilla. Logo files: `public/brand/` (`shopzilla-logo.svg` lockup, `shopzilla-mark.svg` bag mark, PNG exports).
- Voice: all UI text follows ASD-STE100 Simplified Technical English: short sentences, one instruction per sentence, simple approved words ("category", never "aisle").

## Evidence on Hand

- Real: the backend rules above (shipping threshold, per-shop split, Razorpay, delivered-only reviews, seller product limit) and whatever products, ratings and photos real sellers upload.
- Absent, never fabricate: customer counts, sales figures, testimonials, press, partner logos, delivery-time promises, return policies or discounts. The backend has no returns, coupons or sale prices beyond MRP versus price.

## Product Principles

1. **Only real claims.** The storefront states only rules the backend enforces and data that exists. No invented numbers, quotes or offers.
2. **Both sides first-class.** A buyer's checkout and a seller's order queue get the same care.
3. **Plain words.** STE English everywhere, so every buyer and seller in India can read it fast.
4. **Phone first.** Every flow works at 390px before it works at 1440px.
5. **Show the seller's goods.** The sellers' own product photos and data carry the pages.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast at least 4.5:1, full keyboard use, a visible focus ring on every control, 44px touch targets, real labels on fields. Respect `prefers-reduced-motion`.
