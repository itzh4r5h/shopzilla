import { Suspense } from "react";
import { Await, Link, useLoaderData } from "react-router";
import { ArrowRight, Store } from "lucide-react";
import { listCategories, listProducts } from "../api/catalog";
import { stream } from "../lib/actions";
import { Icon } from "../ui/Icon";
import { CategoryIcon } from "../ui/CategoryIcon";
import { ProductCard } from "../ui/ProductCard";
import { SkeletonBlock, SkeletonCards } from "../ui/Skeleton";
import { useUser } from "../router/useUser";

/** Nothing here blocks the first paint: categories and new arrivals stream in. */
export const loader = () => ({
  categories: stream(listCategories()).then((d) => d.categories),
  newIn: stream(listProducts({ sort: "newest", limit: 8 })).then((d) => d.products),
});

// Category tiles rotate through the Sticker fills; the first one is the big one.
const TILE = [
  "card--primary md:col-span-2 md:row-span-2 tilt-l",
  "card--highlight md:col-span-2 tilt-r",
  "card--inverse tilt-l",
  "tilt-r",
];

export const Component = () => {
  const { categories, newIn } = useLoaderData();
  const user = useUser();

  return (
    <>
      {/* Hero: the promise, two actions, and the shop's categories as stickers. */}
      <section className="wrap grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-12 items-center pt-10 pb-16 md:pt-16 md:pb-24">
        <div className="flex flex-col gap-6 min-w-0">
          <h1 className="text-display md:text-hero">Many shops, one cart.</h1>
          <p className="text-lead max-w-[34ch]">Independent shops in India sell food, electronics, furniture and more.</p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Link to="/products?sort=newest" className="btn btn--primary btn--lg">See new products</Link>
            <a href="#categories" className="btn btn--ghost btn--lg">See all categories</a>
          </div>
        </div>
        <div className="relative -rotate-2 min-w-0">
          <div className="diecut rounded-photo bg-slot aspect-[5/4] grid grid-cols-2 gap-5 p-8">
            {["shirt", "headphones", "cooking-pot", "apple"].map((icon, i) => (
              <span
                key={icon}
                className={`grid place-items-center rounded-card diecut ${["bg-primary text-on-primary rotate-2", "bg-highlight text-ink -rotate-3", "bg-inverse text-on-inverse -rotate-1", "bg-surface text-primary rotate-3"][i]}`}
              >
                <CategoryIcon name={icon} size={32} className="w-1/3 h-auto max-w-16" />
              </span>
            ))}
          </div>
          <p className="absolute -top-5 -right-2 rotate-6 tag diecut font-display text-title px-5 py-2">
            Free delivery over ₹500
          </p>
        </div>
      </section>

      {/* Categories: the real categories as a bento of coloured tiles. */}
      <section id="categories" className="band band--paper scroll-mt-20">
        <div className="wrap">
          <div className="flex flex-wrap items-end justify-between gap-4 pb-10">
            <h2 className="text-section md:text-display">Shop by category.</h2>
            <p className="max-w-[34ch]">Select a category. Then filter by size, colour or brand.</p>
          </div>
          <Suspense fallback={<SkeletonBlock className="h-96" />}>
            <Await resolve={categories} errorElement={<p>The categories did not load. Refresh the page.</p>}>
              {(list) => (
                <ul className="grid grid-cols-2 md:grid-cols-4 md:auto-rows-[11rem] gap-6">
                  {list.slice(0, 4).map((c, i) => (
                    <li key={c._id} className={i === 0 ? "col-span-2 md:row-span-2" : i === 1 ? "col-span-2" : ""}>
                      <Link
                        to={`/products?category=${c._id}`}
                        className={`card lift h-full flex flex-col justify-between gap-6 p-6 no-underline ${TILE[i % TILE.length]}`}
                      >
                        <CategoryIcon name={c.icon} size={32} />
                        <span className="flex flex-col gap-1">
                          <span className={`font-display leading-none ${i === 0 ? "text-display md:text-hero" : "text-heading"}`}>{c.name}</span>
                          <span className="font-semibold text-label line-clamp-1">{c.subcategories.map((s) => s.name).join(", ")}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Await>
          </Suspense>
        </div>
      </section>

      {/* New in: the newest active products. */}
      <section className="wrap py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-10">
          <h2 className="text-section md:text-display">New products.</h2>
          <Link to="/products?sort=newest" className="link inline-flex items-center gap-1">
            See all new products
            <Icon as={ArrowRight} size={16} />
          </Link>
        </div>
        <Suspense fallback={<SkeletonCards />}>
          <Await resolve={newIn} errorElement={<p>The new products did not load. Refresh the page.</p>}>
            {(products) => (
              <ul className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 md:gap-8">
                {products.map((p, i) => (
                  <li key={p._id} className="min-w-0">
                    <ProductCard product={p} index={i} />
                  </li>
                ))}
              </ul>
            )}
          </Await>
        </Suspense>
      </section>

      {/* Sellers: the marketplace's other side, on lime. */}
      {(!user || user.role === "user") && (
        <section className="band band--lime">
          <div className="wrap flex flex-wrap items-center justify-between gap-8">
            <div className="flex flex-col gap-3 max-w-[40ch]">
              <h2 className="text-section md:text-display">Sell on ShopZilla.</h2>
              <p className="text-lead">Open a shop and add a maximum of 10 products. Send orders to buyers in all of India.</p>
            </div>
            <Link to="/sell" className="btn btn--dark btn--lg">
              <Icon as={Store} size={20} />
              Apply to sell
            </Link>
          </div>
        </section>
      )}
    </>
  );
};
