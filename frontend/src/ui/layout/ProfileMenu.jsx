import { useState } from "react";
import { Link, useFetcher, useLocation } from "react-router";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { CircleUserRound, House, LayoutDashboard, LogOut, Package, Store, UserRound } from "lucide-react";
import { Icon } from "../Icon";

/** The profile picture, or a person icon on lime when there isn't one. */
export const Avatar = ({ user, className = "" }) => (
  <span className={`avatar ${className}`}>
    {user?.profilePic?.url ? <img src={user.profilePic.url} alt="" /> : <Icon as={CircleUserRound} size={24} />}
  </span>
);

/**
 * The avatar button and its menu (md and up): Home and Orders live here (not in the bar),
 * plus profile, the seller or admin area, and sign out. Phones get the links as tabs on
 * the dock instead (BottomBar.jsx), and Sign out in the top bar.
 */
export const ProfileMenu = ({ user, placement = "top" }) => {
  const [anchor, setAnchor] = useState(null);
  const { pathname } = useLocation();
  const signOut = useFetcher();
  const close = () => setAnchor(null);

  const items = [
    { to: "/", label: "Home", icon: House },
    { to: "/orders", label: "Orders", icon: Package },
    { to: "/profile", label: "Profile", icon: UserRound },
    user.role === "user" && { to: "/sell", label: "Sell on ShopZilla", icon: Store },
    (user.role === "seller" || user.role === "admin") && { to: "/seller", label: "Seller hub", icon: Store },
    user.role === "admin" && { to: "/admin", label: "Admin", icon: LayoutDashboard },
  ].filter(Boolean);

  const isHere = (to) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <>
      <button
        type="button"
        className="grid place-items-center rounded-pill cursor-pointer"
        aria-label={`Account menu for ${user.name}`}
        aria-haspopup="menu"
        aria-expanded={anchor ? "true" : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <Avatar user={user} />
      </button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: placement === "top" ? "bottom" : "top", horizontal: "right" }}
        transformOrigin={{ vertical: placement === "top" ? "top" : "bottom", horizontal: "right" }}
      >
        <li className="px-3 pt-1 pb-2 text-label" role="presentation">
          <span className="block font-bold text-ink">{user.name}</span>
          <span className="block text-muted truncate max-w-[14rem]">{user.email}</span>
        </li>
        {items.map(({ to, label, icon }) => (
          <MenuItem key={to} component={Link} to={to} onClick={close} selected={isHere(to)}>
            <Icon as={icon} />
            {label}
          </MenuItem>
        ))}
        <MenuItem
          onClick={() => {
            close();
            signOut.submit(null, { method: "post", action: "/signout" });
          }}
        >
          <Icon as={LogOut} />
          Sign out
        </MenuItem>
      </Menu>
    </>
  );
};
