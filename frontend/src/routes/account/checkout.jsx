import { useEffect, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData } from "react-router";
import { toast } from "react-toastify";
import { CreditCard, MapPin, ShoppingCart, Truck } from "lucide-react";
import { getCart } from "../../api/cart";
import { getProduct } from "../../api/catalog";
import { listAddresses } from "../../api/addresses";
import { cancelPayment, placeOrder, verifyPayment } from "../../api/orders";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatINR, optionText } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { useUser } from "../../router/useUser";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { EmptyState } from "../../ui/EmptyState";
import { PictureSlot } from "../../ui/PictureSlot";

/**
 * Checkout (api-guide §7): the whole cart, or one item with `?buy=<variant>`.
 * Lines and addresses load first; nothing here streams, the page needs both.
 */
export const loader = async ({ request }) => {
  const url = new URL(request.url);
  const buy = url.searchParams.get("buy");
  const qty = Math.max(1, Math.min(10, Number(url.searchParams.get("qty")) || 1));
  const [addresses, lines] = await Promise.all([
    load(request, listAddresses()).then((r) => r.data.addresses),
    buy
      ? load(request, getProduct(url.searchParams.get("slug"))).then(({ data }) => {
          const v = data.variants.find((x) => x._id === buy);
          if (!v) return [];
          return [{ variant: v._id, name: data.product.name, optionValues: v.optionValues, price: v.price, quantity: qty, lineTotal: v.price * qty, image: data.product.media[0]?.images[0]?.url ?? null, available: v.stock >= qty, message: v.stock < qty ? "not enough stock" : null }];
        })
      : load(request, getCart()).then((r) =>
          r.data.cart.items.map((i) => ({ ...i, name: i.product.name }))
        ),
  ]);
  return { addresses, lines, buy: buy ? { variantId: buy, quantity: qty } : null };
};

export const action = async ({ request }) => {
  const body = await readBody(request);
  switch (body.intent) {
    case "place": {
      const payload = { addressId: body.addressId || undefined };
      if (body.buyVariant) payload.buyNow = { variantId: body.buyVariant, quantity: Number(body.buyQty) || 1 };
      return { ...(await attempt(request, () => placeOrder(payload))), intent: "place" };
    }
    case "verify": {
      const result = await attempt(request, () =>
        verifyPayment({
          razorpay_order_id: body.razorpay_order_id,
          razorpay_payment_id: body.razorpay_payment_id,
          razorpay_signature: body.razorpay_signature,
        })
      );
      if (!result.ok) return result;
      const first = result.data?.orders?.[0];
      return redirect(first ? `/orders/${first}?paid=1` : "/orders?paid=1");
    }
    case "cancel": {
      const result = await attempt(request, () => cancelPayment(body.razorpayOrderId));
      // "already paid" means it went through: treat it as success.
      if (!result.ok && /already paid/i.test(result.message)) return redirect("/orders?paid=1");
      return { ...result, intent: "cancel" };
    }
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { addresses, lines, buy } = useLoaderData();
  const user = useUser();
  const place = useFetcher();
  const pay = useFetcher();
  useActionToast(place, { quietSuccess: true });
  useActionToast(pay);
  const [addressId, setAddressId] = useState(addresses.find((a) => a.isDefault)?._id ?? addresses[0]?._id);

  // Once the order exists, hand over to Razorpay Checkout.
  useEffect(() => {
    const res = place.data;
    if (place.state !== "idle" || !res?.ok || res.intent !== "place") return;
    const { payment, skipped } = res.data;
    if (skipped?.length) toast.info(`We removed ${skipped.length} ${skipped.length === 1 ? "item" : "items"} that you cannot buy now.`);
    if (!window.Razorpay) {
      toast.error("The payment window did not open. Make sure that you are online. Then try again.");
      return;
    }
    const rzp = new window.Razorpay({
      key: payment.keyId,
      amount: payment.amount,
      currency: payment.currency,
      order_id: payment.razorpayOrderId,
      name: "ShopZilla",
      prefill: { name: user?.name, email: user?.email },
      theme: { color: getComputedStyle(document.documentElement).getPropertyValue("--sz-color-primary").trim() || undefined },
      handler: (response) => pay.submit({ intent: "verify", ...response }, { method: "post" }),
      modal: { ondismiss: () => pay.submit({ intent: "cancel", razorpayOrderId: payment.razorpayOrderId }, { method: "post" }) },
    });
    rzp.open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.state, place.data]);

  const counted = lines.filter((l) => l.available);
  const subtotal = counted.reduce((s, l) => s + l.lineTotal, 0);

  if (!lines.length) {
    return (
      <div className="wrap">
        <EmptyState icon={ShoppingCart} title="There are no items to buy." action={<Link to="/products" className="btn btn--primary">Find products</Link>} />
      </div>
    );
  }

  return (
    <div className="wrap pt-10">
      <PageHeader title="Place your order." back={buy ? -1 : "/cart"} backLabel={buy ? "Back" : "Back to cart"} />
      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-10 items-start">
        <section className="flex flex-col gap-5" aria-labelledby="ship-to">
          <h2 id="ship-to" className="h-heading flex items-center gap-2">
            <Icon as={MapPin} size={24} />
            Delivery address
          </h2>
          {addresses.length ? (
            <fieldset className="grid sm:grid-cols-2 gap-4">
              <legend className="sr-only">Delivery address</legend>
              {addresses.map((a) => (
                <label key={a._id} className={`card cursor-pointer flex flex-col gap-1 ${addressId === a._id ? "card--highlight" : ""}`}>
                  <span className="flex items-center gap-2 font-bold">
                    <input type="radio" name="address" value={a._id} checked={addressId === a._id} onChange={() => setAddressId(a._id)} className="size-5 accent-[var(--sz-color-inverse)]" />
                    {a.city}
                    {a.isDefault && <span className="tag tag--neutral ml-auto">Default</span>}
                  </span>
                  <span>{a.address}, {a.state} {a.pinCode}</span>
                  <span className="text-label">Phone {a.mobileNumber}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="card card--flat">You have no saved addresses.</p>
          )}
          <Link to="/profile#addresses" className="link w-fit">{addresses.length ? "Add or edit addresses" : "Add an address"}</Link>

          <h2 className="h-heading pt-6">Items.</h2>
          <ul className="flex flex-col gap-4">
            {lines.map((l, i) => (
              <li key={l.variant} className={`flex items-center gap-4 ${l.available ? "" : "opacity-50"}`}>
                <span className="card__photo size-16 shrink-0"><PictureSlot src={l.image} tint={i} iconSize={24} /></span>
                <span className="flex-1 min-w-0">
                  <span className="block font-bold line-clamp-1 first-letter:uppercase">{l.name}</span>
                  <span className="block text-label text-muted">
                    {[optionText(l.optionValues), `qty ${l.quantity}`].filter(Boolean).join(", ")}
                    {!l.available && `, skipped: ${l.message}`}
                  </span>
                </span>
                <span className="figure">{formatINR(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="card card--highlight rotate-1 p-6 md:p-8 flex flex-col gap-5 lg:sticky lg:top-24" aria-label="Payment">
          <p className="flex items-end justify-between gap-4">
            <span className="font-bold">Items</span>
            <span className="font-display text-display leading-none">{formatINR(subtotal)}</span>
          </p>
          <p className="flex items-start gap-2 text-label font-semibold">
            <Icon as={Truck} size={16} className="mt-0.5" />
            Delivery is free for each shop when its items cost more than ₹500. If not, delivery costs ₹79. We keep the items for you for 30 minutes while you pay.
          </p>
          <place.Form method="post">
            <input type="hidden" name="addressId" value={addressId ?? ""} />
            {buy && (
              <>
                <input type="hidden" name="buyVariant" value={buy.variantId} />
                <input type="hidden" name="buyQty" value={buy.quantity} />
              </>
            )}
            <button
              name="intent"
              value="place"
              className="btn btn--primary btn--lg btn--block"
              disabled={!addressId || !counted.length}
              aria-busy={place.state !== "idle" || pay.state !== "idle"}
            >
              <Icon as={CreditCard} size={18} />
              Pay {formatINR(subtotal)}
            </button>
          </place.Form>
        </aside>
      </div>
    </div>
  );
};
