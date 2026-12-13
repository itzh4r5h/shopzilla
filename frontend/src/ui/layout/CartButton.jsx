import { Suspense } from "react";
import { Await, NavLink } from "react-router";
import { ShoppingCart } from "lucide-react";
import { Icon } from "../Icon";

/** Cart as an icon only, with the lime count badge (DESIGN.md, Navigation). */
export const CartButton = ({ cart }) => (
  <Suspense fallback={<CartLink count={0} />}>
    <Await resolve={cart} errorElement={<CartLink count={0} />}>
      {(summary) => <CartLink count={summary?.totalQuantity ?? 0} />}
    </Await>
  </Suspense>
);

const CartLink = ({ count }) => (
  <NavLink
    to="/cart"
    className="icon-btn"
    aria-label={count ? `Cart, ${count} ${count === 1 ? "item" : "items"}` : "Cart"}
  >
    <Icon as={ShoppingCart} size={22} />
    {count > 0 && <span className="count-badge" aria-hidden="true">{count > 99 ? "99+" : count}</span>}
  </NavLink>
);
