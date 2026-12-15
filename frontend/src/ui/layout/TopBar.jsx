import { useRef, useState } from "react";
import { Form, Link, useFetcher, useLocation, useSearchParams } from "react-router";
import { LogIn, LogOut, Search, X } from "lucide-react";
import { Icon } from "../Icon";
import { CartButton } from "./CartButton";
import { ProfileMenu } from "./ProfileMenu";

/**
 * Sticky cream bar. md and up: the sticker logo, search field, cart icon and the avatar menu.
 * Phones: the logo, a search icon that opens the search field over the bar, then Sign out
 * (signed in) or Sign in (signed out); everything else is on the dock (BottomBar.jsx).
 */
export const TopBar = ({ user, cart }) => {
  const [params] = useSearchParams();
  const location = useLocation();
  const { pathname } = location;
  const q = pathname === "/products" ? params.get("q") ?? "" : "";

  // Open for this page only: any navigation (a search, a dock tab) closes it without an effect.
  const [openOn, setOpenOn] = useState(null);
  const searching = openOn === location.key;
  const trigger = useRef(null);
  const closeSearch = (refocus) => {
    setOpenOn(null);
    if (refocus) trigger.current?.focus();
  };

  return (
    <header className="sticky top-0 z-40 bg-paper text-ink border-b-2 border-line">
      <div className="wrap flex items-center gap-3 md:gap-6 h-16 md:h-[4.5rem]">
        <Link to="/" className="shrink-0 no-underline">
          {/* Below 360px the full logo leaves no room for search and Sign out, so the bag mark stands in. */}
          <picture>
            <source media="(max-width: 359.98px)" srcSet="/brand/shopzilla-mark.svg" width="192" height="192" />
            <img src="/brand/shopzilla-logo.svg" alt="ShopZilla" width="800" height="224" className="block h-10 md:h-12 w-auto" />
          </picture>
        </Link>

        <SearchField id="site-search" q={q} className="hidden md:block flex-1 max-w-xl" />

        <div className="md:hidden flex items-center gap-2 ml-auto">
          <button
            ref={trigger}
            type="button"
            className="icon-btn icon-btn--plain"
            aria-label="Search products"
            aria-expanded={searching}
            aria-controls="phone-search"
            onClick={() => setOpenOn(location.key)}
          >
            <Icon as={Search} size={20} />
          </button>
          {user ? <SignOutButton /> : <SignInLink pathname={pathname} />}
        </div>

        <div className="hidden md:flex items-center gap-4 ml-auto">
          {user ? (
            <>
              <CartButton cart={cart} />
              <ProfileMenu user={user} />
            </>
          ) : (
            <SignInLink pathname={pathname} />
          )}
        </div>
      </div>

      {/* Phones: the search field opens over the bar, growing from the search icon. */}
      {searching && (
        <div
          id="phone-search"
          className="search-pop md:hidden absolute inset-0 bg-paper"
          onKeyDown={(e) => e.key === "Escape" && closeSearch(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && closeSearch(false)}
        >
          <div className="wrap h-full flex items-center gap-2">
            <SearchField
              id="phone-search-field"
              q={q}
              placeholder="Search for products"
              autoFocus
              className="flex-1"
              onSubmit={() => closeSearch(false)}
            />
            <button type="button" className="icon-btn icon-btn--plain" aria-label="Close search" onClick={() => closeSearch(true)}>
              <Icon as={X} size={22} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};

/** The pill search field: sends `q` to /products, and shows the current query there. */
const SearchField = ({ id, q, placeholder = "Search for hoodies, rice, headphones", autoFocus, className = "", onSubmit }) => (
  <Form role="search" action="/products" onSubmit={onSubmit} className={`relative min-w-0 ${className}`}>
    <label htmlFor={id} className="sr-only">Search products</label>
    <Icon as={Search} size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
    <input
      id={id}
      key={q}
      type="search"
      name="q"
      defaultValue={q}
      placeholder={placeholder}
      className="input input--pill pl-11 min-w-0"
      enterKeyHint="search"
      autoFocus={autoFocus}
    />
  </Form>
);

/** Sign in, then come back to this page. Create account is linked from the sign-in page. */
const SignInLink = ({ pathname }) => (
  <Link to={`/signin?next=${encodeURIComponent(pathname)}`} className="btn btn--primary btn--sm">
    <Icon as={LogIn} size={16} />
    Sign in
  </Link>
);

/** Phones: the same sign-out the avatar menu sends on desktop (POST /signout). */
const SignOutButton = () => {
  const fetcher = useFetcher();
  return (
    <fetcher.Form method="post" action="/signout">
      <button type="submit" className="btn btn--ghost btn--sm" aria-busy={fetcher.state !== "idle" || undefined}>
        <Icon as={LogOut} size={16} />
        Sign out
      </button>
    </fetcher.Form>
  );
};
