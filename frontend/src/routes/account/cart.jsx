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

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-10 items-start">
        <ul className="flex flex-col gap-6">
          {items.map((item, i) => (
            <li key={item.variant}>
              <CartLine item={item} index={i} />
            </li>
          ))}
        </ul>

        <aside className="card card--highlight rotate-1 p-6 md:p-8 flex flex-col gap-5 lg:sticky lg:top-24" aria-label="Summary">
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
    <article className={`card grid grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[8rem_minmax(0,1fr)] gap-4 ${item.available ? "" : "opacity-60"} ${removing ? "opacity-40" : ""}`}>
      <Link to={`/products/${item.product.slug}`} className="card__photo aspect-square" tabIndex={-1} aria-hidden="true">
        <PictureSlot src={item.image} tint={index} iconSize={32} />
      </Link>
      <div className="flex flex-col gap-2 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={`/products/${item.product.slug}`} className="font-bold text-ink no-underline hover:underline line-clamp-2 first-letter:uppercase">
              {item.product.name}
            </Link>
            <p className="text-label text-muted">{[item.product.brand, optionText(item.optionValues)].filter(Boolean).join(", ")}</p>
          </div>
          <fetcher.Form method="post">
            <input type="hidden" name="variantId" value={item.variant} />
            <button name="intent" value="remove" className="icon-btn" aria-label={`Remove ${item.product.name}`}>
              <Icon as={Trash2} size={18} />
            </button>
          </fetcher.Form>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-auto">
          <span className="flex items-center gap-2">
            <span className="price-tag">{formatINR(item.price)}</span>
            {item.mrp > item.price && <span className="price-mrp">{formatINR(item.mrp)}</span>}
          </span>
          {item.available || item.message?.startsWith("only") ? (
            <div className="flex items-center gap-2" role="group" aria-label={`Quantity of ${item.product.name}`}>
              <QtyButton fetcher={fetcher} item={item} to={qty - 1} disabled={qty <= 1} label="Decrease quantity" icon={Minus} />
              <output className="figure w-6 text-center" aria-live="polite">{qty}</output>
              <QtyButton fetcher={fetcher} item={item} to={qty + 1} disabled={qty >= max} label="Increase quantity" icon={Plus} />
            </div>
          ) : null}
        </div>
        {item.message && <p className="tag tag--danger w-fit">{item.message}</p>}
      </div>
    </article>
  );
};

const QtyButton = ({ fetcher, item, to, disabled, label, icon }) => (
  <button
    type="button"
    className="icon-btn size-9"
    aria-label={label}
    disabled={disabled}
    onClick={() => fetcher.submit({ intent: "quantity", variantId: item.variant, quantity: to }, { method: "post" })}
  >
    <Icon as={icon} size={16} />
  </button>
);
