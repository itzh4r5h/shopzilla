import { useEffect } from "react";
import { Outlet, ScrollRestoration, useLoaderData, useRouteLoaderData } from "react-router";
import { Bounce, ToastContainer } from "react-toastify";
import { ConfirmProvider } from "../ui/ConfirmDialog";
import "../css/toastifyCustom.css";
import { userContext } from "../router/context";
import { peekSession } from "../router/session";
import { getCart } from "../api/cart";
import { TopBar } from "../ui/layout/TopBar";
import { BottomBar } from "../ui/layout/BottomBar";
import { Footer } from "../ui/layout/Footer";
import { NavProgress } from "../ui/layout/NavProgress";
import { ErrorPage } from "../ui/layout/ErrorPage";
import { RouteSeo } from "../router/RouteSeo";
import { prefetchPages } from "../router/pages";

/**
 * Root route. The session middleware has already put the user in context;
 * the cart count streams in so the page never waits for it.
 */
export const loader = ({ context }) => {
  const user = context.get(userContext);
  return {
    user,
    cart: user
      ? getCart()
          .then((r) => r.data.cart.summary)
          .catch(() => null)
      : null,
  };
};

// Refetch the user and cart after writes (actions), not on every click.
export const shouldRevalidate = ({ formMethod, defaultShouldRevalidate }) =>
  formMethod ? defaultShouldRevalidate : false;

const Shell = ({ children, user, cart }) => (
  <ConfirmProvider>
    <div className="min-h-dvh flex flex-col bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 btn btn--primary btn--sm">
        Go to the main content
      </a>
      <NavProgress />
      <TopBar user={user} cart={cart} />
      <main id="main" className="flex-1 min-w-0">{children}</main>
      <Footer dock={Boolean(user)} />
      <BottomBar user={user} cart={cart} />
      <ToastContainer
        position="top-center"
        autoClose={3500}
        limit={3}
        newestOnTop
        closeOnClick
        hideProgressBar
        pauseOnHover={false}
        pauseOnFocusLoss={false}
        draggable={false}
        theme="colored"
        transition={Bounce}
      />
      <ScrollRestoration />
      <RouteSeo />
    </div>
  </ConfirmProvider>
);

export const Component = () => {
  const data = useLoaderData();
  const user = data ? data.user : peekSession();
  const cart = data?.cart ?? null;
  const role = user?.role ?? null;
  useEffect(() => prefetchPages(role), [role]);
  return (
    <Shell user={user} cart={cart}>
      <Outlet />
    </Shell>
  );
};

/** First load, before the root loader answers: the bar and a quiet page. */
export const HydrateFallback = () => (
  <div className="min-h-dvh flex flex-col bg-paper">
    <div className="bg-inverse h-16" />
    <div className="nav-progress" role="progressbar" aria-label="Loading ShopZilla" />
  </div>
);

/** Errors outside any page keep the bars, so the visitor can still get around. */
export const ErrorBoundary = () => {
  const data = useRouteLoaderData("root");
  return (
    <Shell user={data ? data.user : peekSession()} cart={data?.cart ?? null}>
      <ErrorPage />
    </Shell>
  );
};
