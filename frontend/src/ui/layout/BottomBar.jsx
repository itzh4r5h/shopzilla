import { NavLink } from "react-router";
import { House, LayoutDashboard, Package, ShoppingCart, Store, UserRound } from "lucide-react";
import { Icon } from "../Icon";
import { CartCount, CountBadge } from "./CartButton";

/**
 * Phones only (< md), signed in only: the mint dock fixed at the bottom; the footer leaves
 * room for it. On a phone there is no avatar menu: the links it holds on desktop are tabs
 * here (Home, Orders, Cart, the seller or admin area, Profile). Sign out is in the top bar,
 * and signed-out visitors find Sign in and Create account in the home banner.
 */
export const BottomBar = ({ user, cart }) => {
  if (!user) return null;

  const areas = [
    user.role === "user" && { to: "/sell", label: "Sell", name: "Sell on ShopZilla", icon: Store },
    (user.role === "seller" || user.role === "admin") && { to: "/seller", label: "Seller hub", short: "Seller", icon: Store },
    user.role === "admin" && { to: "/admin", label: "Admin", icon: LayoutDashboard },
  ].filter(Boolean);

  return (
    <Dock count={4 + areas.length}>
      <li>
        <Tab to="/" end icon={House} label="Home" />
      </li>
      <li>
        <Tab to="/orders" icon={Package} label="Orders" />
      </li>
      <li>
        <CartCount cart={cart}>
          {(count, name) => <Tab to="/cart" icon={ShoppingCart} label="Cart" name={name} badge={count} />}
        </CartCount>
      </li>
      {areas.map((area) => (
        <li key={area.to}>
          <Tab {...area} />
        </li>
      ))}
      <li>
        <Tab to="/profile" icon={UserRound} label="Profile" picture={user.profilePic?.url} />
      </li>
    </Dock>
  );
};

const Dock = ({ count, children }) => (
  <nav aria-label="Main" className="md:hidden fixed inset-x-0 bottom-0 z-40 px-2 pb-3 pointer-events-none">
    <ul className="dock pointer-events-auto" style={{ "--dock-items": count }}>
      {children}
    </ul>
  </nav>
);

/**
 * One tab: the icon (or the profile picture) on its pill, the label under it. `short` is the
 * label on the narrowest phones; `name` is the accessible name when it says more than the label.
 */
const Tab = ({ to, end, icon, label, short, name, badge = 0, picture }) => (
  <NavLink to={to} end={end} className="dock__item" aria-label={name ?? (short ? label : undefined)}>
    <span className="dock__mark">
      {picture ? (
        <span className="avatar">
          <img src={picture} alt="" />
        </span>
      ) : (
        <Icon as={icon} size={22} />
      )}
      <CountBadge count={badge} />
    </span>
    <span className="dock__label">
      {short ? (
        <>
          <span className="dock__long">{label}</span>
          <span className="dock__short">{short}</span>
        </>
      ) : (
        label
      )}
    </span>
  </NavLink>
);
