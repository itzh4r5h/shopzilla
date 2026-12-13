import { Link, useLocation } from "react-router";
import { LogIn } from "lucide-react";
import { Icon } from "../Icon";
import { CartButton } from "./CartButton";
import { ProfileMenu } from "./ProfileMenu";

/** Phones only (< md): cart and avatar in an ink die-cut bar at the bottom. */
export const BottomBar = ({ user, cart }) => {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Account" className="md:hidden sticky bottom-0 z-40 px-4 pb-3 pt-2 pointer-events-none">
      <div className="pointer-events-auto mx-auto max-w-xs flex items-center justify-around gap-6 h-16 px-6 rounded-pill bg-inverse text-on-inverse diecut">
        {user ? (
          <>
            <CartButton cart={cart} />
            <ProfileMenu user={user} placement="bottom" />
          </>
        ) : (
          <Link to={`/signin?next=${encodeURIComponent(pathname)}`} className="btn btn--primary btn--sm">
            <Icon as={LogIn} size={16} />
            Sign in
          </Link>
        )}
      </div>
    </nav>
  );
};
