import { Link, useFetcher, useLoaderData } from "react-router";
import { Minus, Plus, ShoppingBag, ShoppingCart, Trash2 } from "lucide-react";
import { clearCart, getCart, removeFromCart, setCartQuantity } from "../../api/cart";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatINR, optionText } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PictureSlot } from "../../ui/PictureSlot";
import { PageHeader } from "../../ui/PageHeader";
import { EmptyState } from "../../ui/EmptyState";

export const loader = async ({ request }) => (await load(request, getCart())).data.cart;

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
  const { items, summary } = useLoaderData();
  const clear = useFetcher();
  useActionToast(clear);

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

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] gap-10 items-start">
        <ul className="@container card p-2 sm:p-3 flex flex-col" aria-label="Items">
          {items.map((item, i) => (
            <li key={item.variant} className="border-t-2 border-dashed border-line first:border-t-0">
              <CartLine item={item} index={i} />
            </li>
          ))}
        </ul>

        <aside className="card card--highlight p-6 md:p-8 flex flex-col gap-5 lg:sticky lg:top-24" aria-label="Summary">
          <h2 className="h-heading">Summary.</h2>
          <dl className="flex flex-col gap-2 font-semibold">
            <Row label={`Items (${summary.totalQuantity})`} value={formatINR(summary.mrpTotal)} />
            {summary.savings > 0 && <Row label="You save" value={`− ${formatINR(summary.savings)}`} />}
            <Row label="Delivery for each shop" value="₹79, free over ₹500" />
          </dl>
          <hr className="border-0 border-t-2 border-dashed border-ink/30" />
          <p className="flex items-end justify-between gap-4">
            <span className="font-bold">Subtotal</span>
            <span className="font-display text-display leading-none">{formatINR(summary.subtotal)}</span>
          </p>
          {summary.itemsCount > 0 ? (
            <Link to="/checkout" className="btn btn--primary btn--lg btn--block">
              <Icon as={ShoppingBag} size={18} />
              Continue to payment
            </Link>
          ) : (
            <p className="font-bold">You cannot buy the items in your cart now.</p>
          )}
        </aside>
      </div>
    </div>
  );
};

const Row = ({ label, value }) => (
  <div className="flex justify-between gap-4">
    <dt>{label}</dt>
    <dd className="text-right">{value}</dd>
  </div>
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
