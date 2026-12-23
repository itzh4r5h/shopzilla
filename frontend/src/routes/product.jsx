import { useMemo, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Swiper, SwiperSlide } from "swiper/react";
import { Pagination as SwiperPagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/pagination";
import { MapPin, Minus, PencilLine, Plus, ShoppingCart, Star, Store, Zap } from "lucide-react";
import { getProduct } from "../api/catalog";
import { addToCart } from "../api/cart";
import { deleteReview, getMyReview, listReviews, saveReview } from "../api/reviews";
import { attempt, load, readBody, stream, unknownIntent } from "../lib/actions";
import { formatDate, formatINR } from "../lib/format";
import { userContext } from "../router/context";
import { useUser } from "../router/useUser";
import { useActionToast } from "../hooks/useActionToast";
import { Icon } from "../ui/Icon";
import { PictureSlot } from "../ui/PictureSlot";
import { Stars } from "../ui/Stars";
import { ReviewDialog } from "../ui/ReviewDialog";
import { SkeletonBlock, SkeletonLines } from "../ui/Skeleton";
import { absoluteUrl, breadcrumbs, snippet } from "../lib/seo";
import { Deferred } from "../ui/Deferred";

/** Product page: its own title, photo and description, and schema.org Product data for rich results. */
export const handle = {
  seo: async ({ data: loaded }) => {
    const data = await loaded?.page.catch(() => null);
    if (!data) return null;
    const { product, variants = [], shop } = data;
    const path = `/products/${product.slug}`;
    const photos = product.media.flatMap((m) => m.images.map((im) => im.url)).slice(0, 10);
    const named = product.name.toLowerCase().startsWith(product.brand.toLowerCase()) ? product.name : `${product.brand} ${product.name}`;
    const prices = variants.map((v) => v.price);
    const low = prices.length ? Math.min(...prices) : product.priceRange?.min;
    const high = prices.length ? Math.max(...prices) : product.priceRange?.max;
    const description = snippet(`${product.description}${low ? ` From ${formatINR(low)}.` : ""}`);

    return {
      title: named,
      description,
      path,
      image: photos[0],
      type: "product",
      noindex: !variants.length,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Product",
            name: product.name,
            description: snippet(product.description, 5000),
            url: absoluteUrl(path),
            image: photos,
            brand: { "@type": "Brand", name: product.brand },
            category: [product.category?.name, product.subcategory?.name].filter(Boolean).join(" > "),
            sku: variants[0]?.sku,
            additionalProperty: product.specs?.map((s) => ({ "@type": "PropertyValue", name: s.name, value: String(s.value) })),
            ...(product.rating?.count > 0 && {
              aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating.average, reviewCount: product.rating.count, bestRating: 5, worstRating: 1 },
            }),
            ...(low && {
              offers: {
                "@type": "AggregateOffer",
                priceCurrency: "INR",
                lowPrice: low,
                highPrice: high,
                offerCount: variants.length,
                availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
                url: absoluteUrl(path),
                ...(shop?.shopName && { seller: { "@type": "Organization", name: shop.shopName } }),
              },
            }),
          },
          breadcrumbs([
            ["Home", "/"],
            [product.category.name, `/products?category=${product.category._id}`],
            [product.subcategory.name, `/products?category=${product.category._id}&subcategory=${product.subcategory._id}`],
            [product.name, path],
          ]),
        ],
      },
    };
  },
};

const read = async ({ params, request, context }) => {
  const { data } = await load(request, getProduct(params.slug));
  const user = context.get(userContext);
  const url = new URL(request.url);
  const reviewQuery = { sort: url.searchParams.get("reviews") ?? "newest", limit: 10 };
  return {
    ...data,
    reviews: stream(listReviews(data.product._id, reviewQuery)),
    myReview: user?.orderedProducts?.includes(data.product._id)
      ? stream(getMyReview(data.product._id)).then((d) => d.review)
      : null,
  };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

// Reviews re-sort without refetching the product; writes refetch everything.
export const shouldRevalidate = ({ currentUrl, nextUrl, formMethod, defaultShouldRevalidate }) =>
  formMethod || currentUrl.pathname !== nextUrl.pathname || currentUrl.search !== nextUrl.search ? defaultShouldRevalidate : false;

export const action = async ({ request, params, context }) => {
  const body = await readBody(request);
  const user = context.get(userContext);
  if (!user) throw redirect(`/signin?next=${encodeURIComponent(`/products/${params.slug}`)}`);

  switch (body.intent) {
    case "add-to-cart":
      return attempt(request, () => addToCart(body.variantId, Number(body.quantity) || 1));
    case "buy-now":
      return redirect(`/checkout?buy=${body.variantId}&qty=${Number(body.quantity) || 1}&slug=${params.slug}`);
    case "save-review":
      return attempt(request, () => saveReview(body.productId, { rating: Number(body.rating), comment: body.comment ?? "" }));
    case "delete-review":
      return attempt(request, () => deleteReview(body.productId));
    default:
      return unknownIntent(body.intent);
  }
};

/** The first photo of a photo-option value (a colour), or null when it has none of its own. */
const swatchPhoto = (media, value) => media.find((m) => m.optionValue === value)?.images[0]?.url ?? null;

/** Picks the variant whose option values match the user's choices. */
const useSelection = (product, variants) => {
  const [params, setParams] = useSearchParams();
  const fallback = variants.find((v) => v.stock > 0) ?? variants[0];
  const chosen = Object.fromEntries(
    product.options.map((o) => [
      o.name,
      params.get(o.name) ?? fallback?.optionValues.find((x) => x.name === o.name)?.value,
    ])
  );
  const variant = variants.find((v) => v.optionValues.every((ov) => chosen[ov.name] === ov.value)) ?? null;
  const choose = (name, value) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries({ ...chosen, [name]: value })) next.set(k, v);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  // A value is available if some in-stock variant has it with the other picks.
  const available = (name, value) =>
    variants.some(
      (v) =>
        v.stock > 0 &&
        v.optionValues.every((ov) => (ov.name === name ? ov.value === value : chosen[ov.name] === ov.value))
    );
  return { chosen, variant, choose, available };
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} resetOn="path" fallback={<div className="wrap pt-8 grid md:grid-cols-2 gap-10"><SkeletonBlock className="aspect-square" /><SkeletonLines lines={6} /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { product, variants, shop, reviews, myReview } = data;
  const user = useUser();
  const { chosen, variant, choose, available } = useSelection(product, variants);
  const [qty, setQty] = useState(1);
  // The product's specs, then the selected variant's own (api-guide §6); those change with the selection.
  const specs = [...product.specs, ...(variant?.specs ?? [])];
  const cart = useFetcher();
  useActionToast(cart);

  // Images follow the photo option (usually Colour; api-guide §6); null holds the general ones.
  const photoOption = product.photoOption ?? null;
  const images = useMemo(() => {
    const byValue = product.media.find((m) => m.optionValue && m.optionValue === chosen[photoOption]);
    const general = product.media.find((m) => m.optionValue === null);
    return (byValue ?? general ?? product.media[0])?.images ?? [];
  }, [product.media, chosen, photoOption]);

  const ownProduct = user && product.seller?._id === user._id;
  const maxQty = Math.min(10, variant?.stock ?? 0);
  const busy = cart.state !== "idle";

  return (
    <article className="wrap pt-8 flex flex-col gap-10">
      <nav aria-label="Breadcrumb" className="text-label font-bold flex flex-wrap gap-2 text-muted">
        <Link className="link" to={`/products?category=${product.category._id}`}>{product.category.name}</Link>
        <span aria-hidden="true">/</span>
        <Link className="link" to={`/products?category=${product.category._id}&subcategory=${product.subcategory._id}`}>{product.subcategory.name}</Link>
      </nav>

      {/*
        The photo and the details share their own grid, so the sticky photo stays beside the details
        and stops where they end, before the reviews.
      */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 md:gap-10 lg:gap-14 items-start">
      {/* Pictures */}
      <div className="min-w-0 md:sticky md:top-24">
        <div className="diecut rounded-photo overflow-hidden bg-slot aspect-square">
          {images.length ? (
            <Swiper modules={[SwiperPagination]} pagination={{ clickable: true }} className="h-full" key={chosen[photoOption]}>
              {images.map((img, i) => (
                <SwiperSlide key={img.fileId ?? i}>
                  <img src={img.url} alt={`${product.name}, photo ${i + 1} of ${images.length}`} className="w-full h-full object-cover" />
                </SwiperSlide>
              ))}
            </Swiper>
          ) : (
            <PictureSlot iconSize={96} />
          )}
        </div>
      </div>

      {/* Details */}
      <div className="flex flex-col gap-6 min-w-0">
        <header className="flex flex-col gap-3">
          {product.brand && <p className="font-bold text-muted">{product.brand}</p>}
          <h1 className="text-section md:text-display first-letter:uppercase">{product.name}</h1>
          {product.rating.count > 0 && (
            <a href="#reviews" className="inline-flex items-center gap-2 w-fit font-bold no-underline">
              <Stars value={product.rating.average} />
              <span>{product.rating.average.toFixed(1)}</span>
              <span className="text-muted">({product.rating.count} ratings)</span>
            </a>
          )}
        </header>

        <div className="flex flex-wrap items-center gap-3">
          <span className="price-tag text-heading px-5 py-1">{formatINR(variant?.price ?? product.priceRange.min)}</span>
          {variant?.mrp > variant?.price && (
            <>
              <span className="price-mrp text-lead">{formatINR(variant.mrp)}</span>
              <span className="tag">{Math.round((1 - variant.price / variant.mrp) * 100)}% off</span>
            </>
          )}
        </div>

        {/* Options */}
        {product.options.map((o) => (
          <fieldset key={o.name} className="flex flex-col gap-2">
            <legend className="font-bold pb-2">
              {o.name}: <span className="text-link">{chosen[o.name]}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {o.values.map((v) => {
                const inStock = available(o.name, v);
                // Photos are grouped by the photo option's values (api-guide §6), so a value
                // with its own photos is picked by its first photo, as on Myntra.
                const photo = o.name === photoOption ? swatchPhoto(product.media, v) : null;
                return photo ? (
                  <button
                    key={v}
                    type="button"
                    className="swatch"
                    aria-pressed={chosen[o.name] === v}
                    aria-label={inStock ? v : `${v}, out of stock`}
                    title={v}
                    data-sold-out={inStock ? undefined : ""}
                    onClick={() => choose(o.name, v)}
                  >
                    <img src={photo} alt="" loading="lazy" />
                  </button>
                ) : (
                  <button
                    key={v}
                    type="button"
                    className={`chip ${inStock ? "" : "line-through opacity-60"}`}
                    aria-pressed={chosen[o.name] === v}
                    onClick={() => choose(o.name, v)}
                  >
                    {v}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

        <p aria-live="polite">
          {!variant ? (
            <span className="tag tag--neutral">This combination is not available</span>
          ) : variant.stock === 0 ? (
            <span className="tag tag--danger">Out of stock</span>
          ) : variant.stock <= 5 ? (
            <span className="tag tag--warning">Only {variant.stock} left</span>
          ) : (
            <span className="tag tag--success">In stock</span>
          )}
        </p>

        {/* Buy */}
        {ownProduct ? (
          <p className="card card--flat">This is your product. Buyers see the buy buttons here.</p>
        ) : (
          <cart.Form method="post" className="flex flex-col gap-4">
            <input type="hidden" name="variantId" value={variant?._id ?? ""} />
            <input type="hidden" name="quantity" value={qty} />
            <div className="flex items-center gap-4">
              <span className="font-bold" id="qty-label">Quantity</span>
              <div className="flex items-center gap-3" role="group" aria-labelledby="qty-label">
                <button type="button" className="icon-btn" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((n) => n - 1)}>
                  <Icon as={Minus} size={18} />
                </button>
                <output className="figure text-title w-6 text-center" aria-live="polite">{qty}</output>
                <button type="button" className="icon-btn" aria-label="Increase quantity" disabled={qty >= maxQty} onClick={() => setQty((n) => n + 1)}>
                  <Icon as={Plus} size={18} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <button name="intent" value="add-to-cart" className="btn btn--ghost btn--lg" disabled={!variant || maxQty === 0} aria-busy={busy}>
                <Icon as={ShoppingCart} size={18} />
                Add to cart
              </button>
              <button name="intent" value="buy-now" className="btn btn--primary btn--lg" disabled={!variant || maxQty === 0}>
                <Icon as={Zap} size={18} />
                Buy now
              </button>
            </div>
          </cart.Form>
        )}

        {/* Shop (absent for products an admin listed without a shop) */}
        {shop && (
        <aside className="card card--highlight flex items-center gap-4">
          <span className="avatar bg-surface"><Icon as={Store} /></span>
          <div className="min-w-0">
            <p className="font-bold">Sold by {shop.shopName}</p>
            <p className="text-label inline-flex items-center gap-1">
              <Icon as={MapPin} size={16} />
              Sent from {shop.address.city}, {shop.address.state}
            </p>
          </div>
        </aside>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="h-heading">Description.</h2>
          <p className="whitespace-pre-line">{product.description}</p>
        </section>

        {specs.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="h-heading">Details.</h2>
            <dl className="card card--flat grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              {specs.map((s) => {
                const unit = product.subcategory.specs?.find((d) => d.name === s.name)?.unit;
                const value = s.value === true ? "Yes" : s.value === false ? "No" : `${s.value}${unit ? ` ${unit}` : ""}`;
                return (
                  <div key={s.name} className="contents">
                    <dt className="font-bold text-muted">{s.name}</dt>
                    <dd>{value}</dd>
                  </div>
                );
              })}
            </dl>
          </section>
        )}
      </div>
      </div>

      <Reviews product={product} reviews={reviews} myReview={myReview} />
    </article>
  );
};

const REVIEW_SORTS = [
  { value: "newest", label: "Newest" },
  { value: "highest", label: "Highest" },
  { value: "lowest", label: "Lowest" },
];

const Reviews = ({ product, reviews, myReview }) => {
  const [params, setParams] = useSearchParams();
  const sort = params.get("reviews") ?? "newest";
  return (
    <section id="reviews" className="band band--paper rounded-card px-5 md:px-10 scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8">
        <h2 className="text-section md:text-display">Reviews.</h2>
        <div className="flex gap-2" role="group" aria-label="Sort reviews">
          {REVIEW_SORTS.map((s) => (
            <button
              key={s.value}
              type="button"
              className="chip"
              aria-pressed={sort === s.value}
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("reviews", s.value);
                setParams(next, { replace: true, preventScrollReset: true });
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {myReview && (
        <Deferred resolve={myReview} resetOn="path" fallback={null}>{(mine) => <MyReview product={product} review={mine} />}</Deferred>
      )}

      <Deferred resolve={reviews} resetOn="path" fallback={<SkeletonLines lines={6} />} errorElement={<p>The reviews did not load.</p>}>
        {({ reviews: list, rating }) => (
          <div className="grid grid-cols-1 md:grid-cols-[16rem_minmax(0,1fr)] gap-10">
            <Breakdown rating={rating} />
            {list.length ? (
              <ul className="flex flex-col">
                {list.map((r) => (
                  <li key={r._id} className="flex flex-col gap-1 py-4 border-b-2 border-dashed border-rule last:border-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-bold text-ink">{r.user.name}</span>
                      <Stars value={r.rating} />
                      <span className="text-label text-muted">{formatDate(r.createdAt)}</span>
                    </div>
                    {r.comment && <p>{r.comment}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-bold">There are no written reviews.</p>
            )}
          </div>
        )}
      </Deferred>
    </section>
  );
};

const Breakdown = ({ rating }) => (
  <div className="flex flex-col gap-3">
    <p className="flex items-end gap-2">
      <span className="font-display text-hero leading-none text-ink">{rating.average.toFixed(1)}</span>
      <span className="pb-2 font-bold text-muted">of 5</span>
    </p>
    <Stars value={rating.average} size={20} />
    <p className="text-label font-bold text-muted">{rating.count} ratings</p>
    <ul className="flex flex-col gap-1 pt-2">
      {[5, 4, 3, 2, 1].map((n) => {
        const count = rating.breakdown?.[n] ?? 0;
        const pct = rating.count ? Math.round((count / rating.count) * 100) : 0;
        return (
          <li key={n} className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2 text-label font-bold">
            <span className="inline-flex items-center gap-1">{n}<Icon as={Star} size={14} fill="currentColor" /></span>
            <span className="h-2.5 rounded-pill bg-surface overflow-hidden">
              <span className="block h-full bg-primary rounded-pill" style={{ width: `${pct}%` }} />
            </span>
            <span className="text-right text-muted">{count}</span>
          </li>
        );
      })}
    </ul>
  </div>
);

/** The signed-in buyer's own review: their stars and words, or an invitation to write one. */
const MyReview = ({ product, review }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="card card--primary flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
      {review ? (
        <div className="flex flex-col gap-1 min-w-0">
          <p className="flex flex-wrap items-center gap-3 font-bold">
            Your review
            {/* On paper: the stars are yellow, like this card. */}
            <span className="inline-flex rounded-pill bg-surface px-2 py-1">
              <Stars value={review.rating} label={`You rated it ${review.rating} out of 5`} />
            </span>
          </p>
          {review.comment && <p className="line-clamp-2">{review.comment}</p>}
        </div>
      ) : (
        <p className="font-bold">You bought this. How was it?</p>
      )}
      <button type="button" className="btn btn--sm bg-surface text-ink shrink-0 self-start sm:self-auto" onClick={() => setOpen(true)}>
        <Icon as={review ? PencilLine : Star} size={16} />
        {review ? "Edit review" : "Write a review"}
      </button>
      <ReviewDialog
        open={open}
        onClose={() => setOpen(false)}
        productId={product._id}
        name={product.name}
        image={product.media?.find((m) => !m.optionValue)?.images?.[0]?.url ?? product.media?.[0]?.images?.[0]?.url ?? null}
        review={review}
      />
    </div>
  );
};
