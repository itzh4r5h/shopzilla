import { Suspense } from "react";
import { Await, Link, useLoaderData, useNavigation } from "react-router";
import { ArrowRight, BadgeCheck, CreditCard, ShieldCheck, Star, Store, Truck } from "lucide-react";
import { listCategories, listProducts } from "../api/catalog";
import { stream } from "../lib/actions";
import { formatINR } from "../lib/format";
import { Icon } from "../ui/Icon";
import { CategoryIcon } from "../ui/CategoryIcon";
import { ProductCard } from "../ui/ProductCard";
import { SkeletonBlock, SkeletonCards } from "../ui/Skeleton";
import { useUser } from "../router/useUser";

/**
 * Nothing here blocks the first paint: every list streams in.
 * `?shelf=<category id>` picks the tab on the new products shelf.
 */
export const loader = ({ request }) => {
  const shelf = new URL(request.url).searchParams.get("shelf") ?? "";
  const newest = stream(listProducts({ sort: "newest", limit: 10 })).then((d) => d.products);
  return {
    shelf,
    categories: stream(listCategories()).then((d) => d.categories),
    featured: newest.then((list) => list.find((p) => p.image) ?? null),
    newIn: shelf ? stream(listProducts({ sort: "newest", limit: 10, category: shelf })).then((d) => d.products) : newest,
    topRated: stream(listProducts({ sort: "rating", limit: 5 })).then((d) => d.products.filter((p) => p.rating?.count > 0)),
  };
};

// Category tiles rotate through the candy fills.
const TINTS = ["bg-primary text-on-primary", "bg-highlight text-on-highlight", "bg-accent text-on-accent", "bg-band text-ink"];

// What the backend really does for every buyer (backend/docs/api-guide.md).
const PERKS = [
  { icon: Truck, title: "Free shipping over ₹500", text: "For each shop order. Below that, ₹79." },
  { icon: CreditCard, title: "One payment", text: "Pay once for items from many shops." },
  { icon: ShieldCheck, title: "Safe payment", text: "Razorpay handles every payment." },
  { icon: BadgeCheck, title: "Real reviews", text: "Only buyers who got the item can review it." },
];

const GRID = "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6";

export const Component = () => {
  const { shelf, categories, featured, newIn, topRated } = useLoaderData();
  const user = useUser();
  const navigation = useNavigation();
  const switching = navigation.state === "loading" && navigation.location?.pathname === "/";

  return (
    <div className="wrap flex flex-col gap-16 md:gap-20 pt-6 md:pt-8">
      {/* Promo stage: the big yellow banner with the newest real product, and two tiles beside it. */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6">
        <div className="card card--primary lg:col-span-8 grid grid-cols-1 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] gap-8 items-center p-6 md:p-10 min-h-[26rem]">
          <div className="flex flex-col gap-5 min-w-0">
            <h1 className="text-display md:text-hero">Many shops, one cart.</h1>
            <p className="text-lead max-w-[32ch]">Independent shops in India sell food, electronics, furniture and more.</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/products?sort=newest" className="btn btn--dark btn--lg">See new products</Link>
              <a href="#categories" className="btn btn--ghost btn--lg">See all categories</a>
            </div>
            {/* Phones have no sign-in in the bars when signed out, so it lives here. */}
            {!user && (
              <div className="md:hidden flex flex-wrap gap-2 pt-5 border-t-2 border-dashed border-line">
                <Link to="/signin" className="btn btn--ghost btn--sm">Sign in</Link>
                <Link to="/signup" className="btn btn--ghost btn--sm">Create account</Link>
              </div>
            )}
          </div>
          <Suspense fallback={<SkeletonBlock className="aspect-square bg-surface" />}>
            <Await resolve={featured} errorElement={<FeaturedFallback />}>
              {(p) => (p ? <Featured product={p} /> : <FeaturedFallback />)}
            </Await>
          </Suspense>
        </div>

        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 md:gap-6">
          <PromoTile
            className="card--highlight"
            icon={Star}
            title="Rated highest."
            text="The products that buyers rate highest."
            to="/products?sort=rating"
            cta="See top rated"
          />
          {user?.role === "seller" ? (
            <PromoTile className="card--accent" icon={Store} title="Seller hub." text="See your orders, stock and earnings." to="/seller" cta="Open the seller hub" />
          ) : user?.role === "admin" ? (
            <PromoTile className="card--accent" icon={Store} title="Admin." text="Approve shops and manage the categories." to="/admin" cta="Open admin" />
          ) : (
            <PromoTile className="card--accent" icon={Store} title="Sell on ShopZilla." text="Open a shop and add a maximum of 10 products." to="/sell" cta="Apply to sell" />
          )}
        </div>
      </section>

      {/* Perks: four things the backend does for every order. */}
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 -mt-8 md:-mt-10">
        {PERKS.map(({ icon, title, text }, i) => (
          <li key={title} className="flex items-center gap-4 p-4 rounded-card border-2 border-line bg-surface">
            <span className={`grid place-items-center size-12 shrink-0 rounded-pill border-2 border-line ${TINTS[i]}`}>
              <Icon as={icon} size={22} />
            </span>
            <span className="flex flex-col min-w-0">
              <span className="font-semibold text-ink">{title}</span>
              <span className="text-label text-muted">{text}</span>
            </span>
          </li>
        ))}
      </ul>

      {/* Categories: every active category as an icon tile. */}
      <section id="categories" className="flex flex-col gap-6 scroll-mt-24">
        <SectionHead title="Shop by category." to="/products" cta="See all products" />
        <Suspense fallback={<SkeletonBlock className="h-36" />}>
          <Await resolve={categories} errorElement={<p>The categories did not load. Refresh the page.</p>}>
            {(list) => (
              <ul className="grid grid-cols-2 min-[360px]:grid-cols-3 sm:grid-cols-4 lg:grid-cols-8 gap-3 md:gap-4">
                {list.map((c, i) => (
                  <li key={c._id} className="min-w-0">
                    <Link
                      to={`/products?category=${c._id}`}
                      className="card lift h-full flex flex-col items-center gap-3 px-2 py-4 text-center no-underline text-ink"
                    >
                      <span className={`grid place-items-center size-14 rounded-pill border-2 border-line ${TINTS[i % TINTS.length]}`}>
                        <CategoryIcon name={c.icon} size={26} />
                      </span>
                      {/* Three tiles to a row on most phones take the smaller label, so "Improvement" fits whole. */}
                      <span className="w-full text-label min-[360px]:max-sm:text-caption font-semibold leading-tight line-clamp-3 sm:line-clamp-2 break-words">{c.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Await>
        </Suspense>
      </section>

      {/* New products, with a tab for each of the first categories. */}
      <section className="flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-section md:text-display">New products.</h2>
          <Suspense fallback={null}>
            <Await resolve={categories} errorElement={null}>
              {(list) => (
                <nav aria-label="New products by category" className="flex gap-2 overflow-x-auto max-w-full p-1 -m-1">
                  <ShelfTab to="/" current={!shelf}>All</ShelfTab>
                  {list.slice(0, 5).map((c) => (
                    <ShelfTab key={c._id} to={`/?shelf=${c._id}`} current={shelf === c._id}>{c.name}</ShelfTab>
                  ))}
                </nav>
              )}
            </Await>
          </Suspense>
        </div>
        <Suspense fallback={<SkeletonCards count={5} className={GRID} />}>
          <Await resolve={newIn} errorElement={<p>The new products did not load. Refresh the page.</p>}>
            {(products) =>
              products.length ? (
                <ul className={`${GRID} transition-opacity ${switching ? "opacity-60" : ""}`} aria-busy={switching}>
                  {products.map((p, i) => (
                    <li key={p._id} className="min-w-0">
                      <ProductCard product={p} index={i} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="card card--flat p-6">
                  {shelf ? (
                    <>
                      There are no products in this category yet.{" "}
                      <Link to="/" className="link" preventScrollReset>See all new products</Link>
                    </>
                  ) : (
                    "There are no products yet."
                  )}
                </p>
              )
            }
          </Await>
        </Suspense>
      </section>

      {/* Top rated: shown only when buyers have rated something. */}
      <Suspense fallback={null}>
        <Await resolve={topRated} errorElement={null}>
          {(products) =>
            products.length > 0 && (
              <section className="flex flex-col gap-6">
                <SectionHead title="Rated highest by buyers." to="/products?sort=rating" cta="See all top rated" />
                <ul className={GRID}>
                  {products.map((p, i) => (
                    <li key={p._id} className="min-w-0">
                      <ProductCard product={p} index={i + 1} />
                    </li>
                  ))}
                </ul>
              </section>
            )
          }
        </Await>
      </Suspense>
    </div>
  );
};

const SectionHead = ({ title, to, cta }) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <h2 className="text-section md:text-display">{title}</h2>
    <Link to={to} className="link inline-flex items-center gap-1">
      {cta}
      <Icon as={ArrowRight} size={16} />
    </Link>
  </div>
);

const ShelfTab = ({ to, current, children }) => (
  <Link to={to} preventScrollReset replace className="chip no-underline shrink-0" aria-current={current ? "true" : undefined}>
    {children}
  </Link>
);

const PromoTile = ({ className, icon, title, text, to, cta }) => (
  <Link to={to} className={`card lift flex flex-col justify-between gap-6 p-6 no-underline ${className}`}>
    <span className="flex items-start justify-between gap-4">
      <span className="flex flex-col gap-2 min-w-0">
        <span className="font-display text-heading leading-none">{title}</span>
        <span className="max-w-[26ch]">{text}</span>
      </span>
      <span className="grid place-items-center size-12 shrink-0 rounded-pill bg-surface text-ink border-2 border-line">
        <Icon as={icon} size={22} />
      </span>
    </span>
    <span className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 decoration-2">
      {cta}
      <Icon as={ArrowRight} size={16} />
    </span>
  </Link>
);

/** The newest product that has a photo, framed on a cream panel inside the banner. */
const Featured = ({ product }) => (
  <Link to={`/products/${product.slug}`} className="lift flex flex-col gap-3 min-w-0 no-underline text-ink">
    <span className="card__photo block aspect-square border-2 border-line bg-surface">
      <img src={product.image} alt={product.name} className="w-full h-full object-cover" />
    </span>
    <span className="flex items-center justify-between gap-3 rounded-pill bg-surface border-2 border-line pl-4 pr-1.5 py-1.5">
      <span className="font-semibold truncate first-letter:uppercase">{product.name}</span>
      <span className="price-tag shrink-0 rounded-pill bg-inverse text-on-inverse px-3 py-1">{formatINR(product.priceRange?.min)}</span>
    </span>
  </Link>
);

/** No product photo yet: four category icons on candy tiles instead of an empty box. */
const FeaturedFallback = () => (
  <div className="grid grid-cols-2 gap-4 aspect-square" aria-hidden="true">
    {["shirt", "headphones", "cooking-pot", "apple"].map((icon, i) => (
      <span
        key={icon}
        className={`grid place-items-center rounded-card border-2 border-line ${["bg-surface text-ink", "bg-highlight text-ink", "bg-accent text-on-accent", "bg-inverse text-on-inverse"][i]}`}
      >
        <CategoryIcon name={icon} size={40} />
      </span>
    ))}
  </div>
);
