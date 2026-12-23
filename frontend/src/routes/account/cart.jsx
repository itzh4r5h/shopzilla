import { Link, useFetcher, useLoaderData } from "react-router";
import { Equal, Minus, Plus, ShoppingBag, ShoppingCart, Trash2, Truck } from "lucide-react";
import { clearCart, getCart, removeFromCart, setCartQuantity } from "../../api/cart";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatINR, optionText } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PictureSlot } from "../../ui/PictureSlot";
import { PageHeader } from "../../ui/PageHeader";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

const read = async ({ request }) => (await load(request, getCart())).data.cart;

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const action = async ({ request }) => {
  const body = await readBody(request);
  switch (body.intent) {
    case "quantity":
      return attempt(request, () => setCartQuantity(body.variantId, Number(body.quantity)));
    case "remove":
      return attempt(request, () => removeFromCart(body.variantId));
    case "clear":
      return attempt(request, () => clearCart());
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-10 flex flex-col gap-4"><PageHeader title="Your cart." /><SkeletonBlock className="h-24" /><SkeletonRows rows={3} className="h-32" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { items, summary } = data;
  const clear = useFetcher();
  useActionToast(clear);
  const saved = summary.savings > 0;
  const count = `${summary.totalQuantity} ${summary.totalQuantity === 1 ? "item" : "items"}`;

  if (!items.length) {
    return (
      <div className="wrap">
        <EmptyState icon={ShoppingCart} title="Your cart is empty." action={<Link to="/products" className="btn btn--primary">Find products</Link>}>
          Products from all shops go into one cart. You pay for all of them together.
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="wrap pt-10">
      <PageHeader title="Your cart." lead="You pay for all items together. Each shop sends its items as a separate order.">
        <clear.Form method="post">
          <button name="intent" value="clear" className="btn btn--ghost btn--sm" aria-busy={clear.state !== "idle"}>
            <Icon as={Trash2} size={16} />
            Remove all items
          </button>
        </clear.Form>
      </PageHeader>

      <div className="flex flex-col gap-3">
        {/* The summary sits above the items and stays right under the top bar (64px + its 2px rule, 72px from md)
            while the list scrolls. Its band is the page colour, so nothing scrolling past shows around the card. */}
        <div className="sticky top-[66px] md:top-[74px] z-30 bg-paper -mx-3 px-3 py-3">
          <aside className="card card--highlight p-4 sm:p-5 md:px-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3" aria-label="Summary">
            {/* Read left to right as a sum: MRP − savings = subtotal. The dl is a two-row grid (the groups are
                display: contents), so every label shares one line and every figure one baseline. The operators sit
                in the column gaps and are hidden from screen readers, which hear the labels. */}
            <dl className="grid grid-flow-col auto-cols-max grid-rows-[auto_auto] items-baseline gap-x-8 lg:gap-x-10 gap-y-1.5 min-w-0">
              {saved && (
                <>
                  <div className="hidden sm:contents">
                    <dt className="text-label font-medium">MRP of {count}</dt>
                    <dd className="figure text-title leading-none">{formatINR(summary.mrpTotal)}</dd>
                  </div>
                  <div className="hidden sm:contents">
                    <dt className="text-label font-medium">You save</dt>
                    <dd className="figure text-title leading-none">
                      <Operator icon={Minus} />
                      <span className="inline-block rounded-pill bg-surface px-2.5 py-1">{formatINR(summary.savings)}</span>
                    </dd>
                  </div>
                </>
              )}
              <div className="contents">
                <dt className="text-label font-medium">
                  Subtotal{saved ? <span className="sm:hidden"> for {count}</span> : ` for ${count}`}
                </dt>
                <dd className="figure text-heading leading-none">
                  {saved && <Operator icon={Equal} className="hidden sm:inline-flex" />}
                  {formatINR(summary.subtotal)}
                  {/* On a phone the other terms are hidden, so the saving goes under the subtotal. */}
                  {saved && (
                    <span className="sm:hidden flex w-fit mt-2 rounded-pill bg-surface px-2.5 py-1 font-body text-label font-bold leading-snug">
                      You save {formatINR(summary.savings)}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
            {summary.itemsCount > 0 ? (
              <Link to="/checkout" className="btn btn--primary btn--lg shrink-0 ml-auto">
                <Icon as={ShoppingBag} size={18} />
                <span className="lg:hidden">Pay</span>
                <span className="hidden lg:inline">Continue to payment</span>
              </Link>
            ) : (
              <p className="font-bold">You cannot buy the items in your cart now.</p>
            )}
          </aside>
        </div>
        <p className="flex items-center gap-2 text-label font-semibold text-ink-soft px-1 -mt-3 mb-1">
          <Icon as={Truck} size={16} className="shrink-0" />
          Delivery for each shop: ₹79, free over ₹500.
        </p>

        <ul className="@container card p-2 sm:p-3 flex flex-col" aria-label="Items">
          {items.map((item, i) => (
            <li key={item.variant} className="border-t-2 border-dashed border-line first:border-t-0">
              <CartLine item={item} index={i} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

// A sign between two terms of the summary's sum. It is pulled into the column gap (the same width as the
// dl's gap) so the figures keep their columns, and screen readers skip it.
const Operator = ({ icon, className = "inline-flex" }) => (
  <span aria-hidden="true" className={`${className} w-8 -ml-8 lg:w-10 lg:-ml-10 justify-center align-middle -translate-y-[0.1em]`}>
    <Icon as={icon} size={20} />
  </span>
);

const CartLine = ({ item, index }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher, { quietSuccess: true });
  const pendingQty = fetcher.formData?.get("intent") === "quantity" ? Number(fetcher.formData.get("quantity")) : null;
  const qty = pendingQty ?? item.quantity;
  const removing = fetcher.formData?.get("intent") === "remove";
  const max = Math.min(10, item.stock || 10);

  return (
    <article
      className={`grid grid-cols-[5rem_minmax(0,1fr)_auto] @2xl:grid-cols-[6rem_minmax(0,1fr)_auto_minmax(6.5rem,auto)_auto] items-start @2xl:items-center gap-x-4 @2xl:gap-x-6 gap-y-3 p-3 @md:p-4 ${item.available ? "" : "opacity-60"} ${removing ? "opacity-40" : ""}`}
    >
      <Link to={`/products/${item.product.slug}`} className="card__photo aspect-square row-span-2 @2xl:row-span-1" tabIndex={-1} aria-hidden="true">
        <PictureSlot src={item.image} tint={index} iconSize={28} />
      </Link>

      <div className="flex flex-col gap-1 min-w-0">
        <Link to={`/products/${item.product.slug}`} className="font-bold text-ink no-underline hover:underline line-clamp-2 first-letter:uppercase">
          {item.product.name}
        </Link>
        <p className="text-label text-muted">{[item.product.brand, optionText(item.optionValues)].filter(Boolean).join(", ")}</p>
        {qty > 1 && <p className="text-label text-muted">{formatINR(item.price)} each</p>}
        {item.message && <p className="tag tag--danger w-fit mt-1">{item.message}</p>}
      </div>

      <div className="col-start-2 row-start-2 @2xl:col-start-auto @2xl:row-start-auto">
        {(item.available || item.message?.startsWith("only")) && (
          <div className="flex items-center gap-1 rounded-pill border-2 border-line p-0.5 w-fit" role="group" aria-label={`Quantity of ${item.product.name}`}>
            <QtyButton fetcher={fetcher} item={item} to={qty - 1} disabled={qty <= 1} label="Decrease quantity" icon={Minus} />
            <output className="figure w-6 text-center" aria-live="polite">{qty}</output>
            <QtyButton fetcher={fetcher} item={item} to={qty + 1} disabled={qty >= max} label="Increase quantity" icon={Plus} />
          </div>
        )}
      </div>

      <p className="col-start-3 row-start-1 @2xl:col-start-auto @2xl:row-start-auto flex flex-col items-end leading-tight">
        <span className="font-bold text-lg figure">{formatINR(item.price * qty)}</span>
        {item.mrp > item.price && <span className="price-mrp">{formatINR(item.mrp * qty)}</span>}
      </p>

      <fetcher.Form method="post" className="col-start-3 row-start-2 @2xl:col-start-auto @2xl:row-start-auto justify-self-end flex">
        <input type="hidden" name="variantId" value={item.variant} />
        <button name="intent" value="remove" className="icon-btn icon-btn--plain" aria-label={`Remove ${item.product.name}`}>
          <Icon as={Trash2} size={18} />
        </button>
      </fetcher.Form>
    </article>
  );
};

const QtyButton = ({ fetcher, item, to, disabled, label, icon }) => (
  <button
    type="button"
    className="icon-btn icon-btn--plain size-9"
    aria-label={label}
    disabled={disabled}
    onClick={() => fetcher.submit({ intent: "quantity", variantId: item.variant, quantity: to }, { method: "post" })}
  >
    <Icon as={icon} size={16} />
  </button>
);
