import { data } from "react-router";
import * as root from "../routes/root";
import { session, requireUser, requireRole, guestOnly } from "./middleware";
import { ErrorPage } from "../ui/layout/ErrorPage";

/**
 * Every route, in React Router data mode. Pages load on demand (`lazy`) and
 * export `Component`, `loader` and `action` as needed. Guards are middleware;
 * a guard's layout has a tiny loader so the middleware always runs.
 */
const page = (load) => ({ lazy: load, ErrorBoundary: ErrorPage });
const guard = (middleware, children, extra = {}) => ({
  middleware: [middleware],
  loader: () => null,
  ErrorBoundary: ErrorPage,
  children,
  ...extra,
});

export const routes = [
  {
    id: "root",
    path: "/",
    middleware: [session],
    loader: root.loader,
    shouldRevalidate: root.shouldRevalidate,
    Component: root.Component,
    ErrorBoundary: root.ErrorBoundary,
    HydrateFallback: root.HydrateFallback,
    children: [
      {
        ErrorBoundary: ErrorPage,
        children: [
          { index: true, ...page(() => import("../routes/home")) },
          { path: "products", ...page(() => import("../routes/products")) },
          { path: "products/:slug", ...page(() => import("../routes/product")) },
          { path: "signout", lazy: () => import("../routes/signout") },
          { path: "verify-email", ...page(() => import("../routes/auth/verify-email")) },
          { path: "verify-email/resend", ...page(() => import("../routes/auth/resend")) },
          { path: "password/forgot", ...page(() => import("../routes/auth/forgot")) },

          guard(guestOnly, [
            { path: "signin", ...page(() => import("../routes/auth/signin")) },
            { path: "signup", ...page(() => import("../routes/auth/signup")) },
          ]),

          guard(requireUser, [
            { path: "cart", ...page(() => import("../routes/account/cart")) },
            { path: "checkout", ...page(() => import("../routes/account/checkout")) },
            { path: "orders", ...page(() => import("../routes/account/orders")) },
            { path: "orders/:id", ...page(() => import("../routes/account/order")) },
            { path: "profile", ...page(() => import("../routes/account/profile")) },
            { path: "sell", ...page(() => import("../routes/account/sell")) },
          ]),

          guard(requireRole("seller", "admin"), [
            {
              path: "seller",
              lazy: () => import("../routes/seller/layout"),
              ErrorBoundary: ErrorPage,
              children: [
                { index: true, ...page(() => import("../routes/seller/overview")) },
                { path: "products", ...page(() => import("../routes/manage/products")), handle: { scope: "seller" } },
                { path: "products/new", middleware: [requireRole("seller")], ...page(() => import("../routes/seller/product-new")) }, // admins can't create products (api-guide §9)
                { path: "products/:id", ...page(() => import("../routes/manage/product")), handle: { scope: "seller" } },
                { path: "out-of-stock", ...page(() => import("../routes/manage/out-of-stock")), handle: { scope: "seller" } },
                { path: "orders", ...page(() => import("../routes/seller/orders")) },
                { path: "orders/:id", ...page(() => import("../routes/seller/order")) },
                { path: "earnings", middleware: [requireRole("seller")], ...page(() => import("../routes/seller/earnings")) },
              ],
            },
          ]),

          guard(requireRole("admin"), [
            {
              path: "admin",
              lazy: () => import("../routes/admin/layout"),
              ErrorBoundary: ErrorPage,
              children: [
                { index: true, ...page(() => import("../routes/admin/overview")) },
                { path: "users", ...page(() => import("../routes/admin/users")) },
                { path: "sellers", ...page(() => import("../routes/admin/sellers")) },
                { path: "sellers/:id", ...page(() => import("../routes/admin/seller")) },
                { path: "applications", ...page(() => import("../routes/admin/applications")) },
                { path: "applications/:id", ...page(() => import("../routes/admin/application")) },
                { path: "products", ...page(() => import("../routes/manage/products")), handle: { scope: "admin" } },
                { path: "products/:id", ...page(() => import("../routes/manage/product")), handle: { scope: "admin" } },
                { path: "out-of-stock", ...page(() => import("../routes/manage/out-of-stock")), handle: { scope: "admin" } },
                { path: "categories", ...page(() => import("../routes/admin/categories")) },
                { path: "categories/:id", ...page(() => import("../routes/admin/category")) },
                { path: "settings", ...page(() => import("../routes/admin/settings")) },
              ],
            },
          ]),

          { path: "*", loader: () => { throw data("Not found", { status: 404 }); }, ErrorBoundary: ErrorPage },
        ],
      },
    ],
  },
];
