import { Suspense } from "react";
import { Await, NavLink } from "react-router";
import { ShoppingCart } from "lucide-react";
import { Icon } from "../Icon";

/** "Cart, 3 items": the cart link's name, so the count is never only a picture. */
const cartLabel = (count) => (count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart");

/**
 * The streamed cart count (0 until it arrives or if it fails), handed to
 * `children(count, label)` with the link's accessible name.
 */
export const CartCount = ({ cart, children }) => (
  <Suspense fallback={children(0, cartLabel(0))}>
    <Await resolve={cart} errorElement={children(0, cartLabel(0))}>
      {(summary) => {
        const count = summary?.totalQuantity ?? 0;
        return children(count, cartLabel(count));
      }}
    </Await>
  </Suspense>
);

/** The count on the pink badge, capped so it fits. */
export const CountBadge = ({ count }) =>
  count > 0 ? <span className="count-badge" aria-hidden="true">{count > 99 ? "99+" : count}</span> : null;

/** Cart as an icon only, with the pink count badge (DESIGN.md, Navigation). */
export const CartButton = ({ cart }) => (
  <CartCount cart={cart}>{(count, label) => <CartLink count={count} label={label} />}</CartCount>
);

const CartLink = ({ count, label }) => (
  <NavLink to="/cart" className="icon-btn" aria-label={label}>
    <Icon as={ShoppingCart} size={22} />
    <CountBadge count={count} />
  </NavLink>
);
