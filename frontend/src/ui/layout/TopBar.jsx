import { Form, Link, useLocation, useSearchParams } from "react-router";
import { LogIn, Search } from "lucide-react";
import { Icon } from "../Icon";
import { CartButton } from "./CartButton";
import { ProfileMenu } from "./ProfileMenu";

/**
 * The pink announcement strip (it scrolls away), then the sticky cream bar:
 * wordmark, search, cart icon and the avatar menu.
 */
export const TopBar = ({ user, cart }) => {
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const q = pathname === "/products" ? params.get("q") ?? "" : "";

  return (
    <>
      <p className="announce">
        <span className="wrap flex items-center justify-center min-h-9 py-1 text-center">
          Free shipping on every shop order over ₹500.
        </span>
      </p>
      <header className="sticky top-0 z-40 bg-paper text-ink border-b-2 border-line">
        <div className="wrap flex items-center gap-3 md:gap-6 h-16 md:h-[4.5rem]">
          <Link to="/" className="font-display text-title md:text-heading leading-none text-ink no-underline shrink-0">
            ShopZilla
          </Link>

          <Form role="search" action="/products" className="flex-1 min-w-0 max-w-xl relative">
            <label htmlFor="site-search" className="sr-only">Search products</label>
            <Icon as={Search} size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              id="site-search"
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search for hoodies, rice, headphones"
              className="input input--pill pl-11 min-w-0"
            />
          </Form>

          <div className="hidden md:flex items-center gap-4 ml-auto">
            {user ? (
              <>
                <CartButton cart={cart} />
                <ProfileMenu user={user} />
              </>
            ) : (
              <Link to={`/signin?next=${encodeURIComponent(pathname)}`} className="btn btn--primary btn--sm">
                <Icon as={LogIn} size={16} />
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
};
