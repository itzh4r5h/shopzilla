import { data } from "react-router";
import * as root from "../routes/root";
import { session, requireUser, requireRole, guestOnly } from "./middleware";
import { ErrorPage } from "../ui/layout/ErrorPage";
import { pageModule } from "./pages";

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
          { index: true, ...page(pageModule("home")) },
          { path: "products", ...page(pageModule("products")) },
          { path: "products/:slug", ...page(pageModule("product")) },
          { path: "privacy", ...page(pageModule("privacy")) },
          { path: "signout", lazy: pageModule("signout") },
          { path: "verify-email", ...page(pageModule("auth/verify-email")) },
          { path: "verify-email/resend", ...page(pageModule("auth/resend")) },
          { path: "password/forgot", ...page(pageModule("auth/forgot")) },

          guard(guestOnly, [
            { path: "signin", ...page(pageModule("auth/signin")) },
            { path: "signup", ...page(pageModule("auth/signup")) },
          ]),

          guard(requireUser, [
            { path: "cart", ...page(pageModule("account/cart")) },
            { path: "checkout", ...page(pageModule("account/checkout")) },
            { path: "orders", ...page(pageModule("account/orders")) },
            { path: "orders/:id", ...page(pageModule("account/order")) },
            { path: "profile", ...page(pageModule("account/profile")) },
            { path: "sell", ...page(pageModule("account/sell")) },
          ]),

          guard(requireRole("seller", "admin"), [
            {
              path: "seller",
              lazy: pageModule("seller/layout"),
              ErrorBoundary: ErrorPage,
              children: [
                { index: true, ...page(pageModule("seller/overview")) },
                { path: "products", ...page(pageModule("manage/products")), handle: { scope: "seller" } },
                { path: "products/new", middleware: [requireRole("seller")], ...page(pageModule("seller/product-new")) }, // admins can't create products (api-guide §9)
                { path: "products/:id", ...page(pageModule("manage/product")), handle: { scope: "seller" } },
                { path: "out-of-stock", ...page(pageModule("manage/out-of-stock")), handle: { scope: "seller" } },
                { path: "orders", ...page(pageModule("seller/orders")) },
                { path: "orders/:id", ...page(pageModule("seller/order")) },
                { path: "earnings", middleware: [requireRole("seller")], ...page(pageModule("seller/earnings")) },
              ],
            },
          ]),

          guard(requireRole("admin"), [
            {
              path: "admin",
              lazy: pageModule("admin/layout"),
              ErrorBoundary: ErrorPage,
              children: [
                { index: true, ...page(pageModule("admin/overview")) },
                { path: "users", ...page(pageModule("admin/users")) },
                { path: "sellers", ...page(pageModule("admin/sellers")) },
                { path: "sellers/:id", ...page(pageModule("admin/seller")) },
                { path: "applications", ...page(pageModule("admin/applications")) },
                { path: "applications/:id", ...page(pageModule("admin/application")) },
                { path: "products", ...page(pageModule("manage/products")), handle: { scope: "admin" } },
                { path: "products/:id", ...page(pageModule("manage/product")), handle: { scope: "admin" } },
                { path: "out-of-stock", ...page(pageModule("manage/out-of-stock")), handle: { scope: "admin" } },
                { path: "categories", ...page(pageModule("admin/categories")) },
                { path: "categories/:id", ...page(pageModule("admin/category")) },
              ],
            },
          ]),

          { path: "*", loader: () => { throw data("Not found", { status: 404 }); }, ErrorBoundary: ErrorPage },
        ],
      },
    ],
  },
];
