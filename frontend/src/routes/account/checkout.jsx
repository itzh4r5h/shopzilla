import { useEffect, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData } from "react-router";
import { toast } from "react-toastify";
import { Clock, CreditCard, MapPin, PencilLine, Plus, ShoppingBag, ShoppingCart, Truck } from "lucide-react";
import { getCart } from "../../api/cart";
import { getProduct } from "../../api/catalog";
import { addAddress, listAddresses, updateAddress } from "../../api/addresses";
import { cancelPayment, placeOrder, verifyPayment } from "../../api/orders";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatINR, optionText } from "../../lib/format";
import { addressFrom } from "../../lib/forms";
import { useActionToast } from "../../hooks/useActionToast";
import { useUser } from "../../router/useUser";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { EmptyState } from "../../ui/EmptyState";
import { PictureSlot } from "../../ui/PictureSlot";
import { AddressDialog } from "../../ui/AddressDialog";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock } from "../../ui/Skeleton";

/**
 * Checkout (api-guide §7): the whole cart, or one item with `?buy=<variant>`.
 * Lines and addresses load first; nothing here streams, the page needs both.
 */
const read = async ({ request }) => {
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

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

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
    case "address-save": {
      const fields = addressFrom(body);
      return attempt(request, () => (body.id ? updateAddress(body.id, fields) : addAddress(fields)));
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

/**
 * Razorpay draws its window on its own site, and Chrome stops a public site from loading
 * images from localhost (or any private address). So the logo goes over as a data URL,
 * read from this site once the page opens; the plain URL stands in until then.
 */
const RAZORPAY_LOGO = "/brand/shopzilla-mark-256.png";
const useDataUrl = (path) => {
  const [dataUrl, setDataUrl] = useState(null);
  useEffect(() => {
    let live = true;
    fetch(path)
      .then((res) => (res.ok ? res.blob() : null))
      .then(
        (blob) =>
          blob &&
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(blob);
          })
      )
      .then((url) => live && url && setDataUrl(url))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [path]);
  return dataUrl;
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-10 flex flex-col gap-6"><PageHeader title="Place your order." /><SkeletonBlock className="h-48" /><SkeletonBlock className="h-64" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { addresses, lines, buy } = data;
  const user = useUser();
  const logo = useDataUrl(RAZORPAY_LOGO);
  const place = useFetcher();
  const pay = useFetcher();
  useActionToast(place, { quietSuccess: true });
  useActionToast(pay);
  const [addressId, setAddressId] = useState(addresses.find((a) => a.isDefault)?._id ?? addresses[0]?._id);
  const [editing, setEditing] = useState(null); // null · "new" · address
  // A first address added here becomes the one to deliver to.
  useEffect(() => {
    if (!addresses.some((a) => a._id === addressId)) setAddressId(addresses.find((a) => a.isDefault)?._id ?? addresses[0]?._id);
  }, [addresses, addressId]);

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
      // The square mark fits Razorpay's logo box (see useDataUrl).
      image: logo ?? new URL(RAZORPAY_LOGO, window.location.origin).href,
      prefill: { name: user?.name, email: user?.email },
      theme: { color: getComputedStyle(document.documentElement).getPropertyValue("--sz-color-primary").trim() || undefined },
      handler: (response) => pay.submit({ intent: "verify", ...response }, { method: "post" }),
      modal: { ondismiss: () => pay.submit({ intent: "cancel", razorpayOrderId: payment.razorpayOrderId }, { method: "post" }) },
    });
    rzp.open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.state, place.data]);

  const chosen = addresses.find((a) => a._id === addressId);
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
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] gap-10 items-start">
        <div className="flex flex-col gap-8 min-w-0">
          <section className="card p-6 md:p-8 flex flex-col gap-5" aria-labelledby="ship-to">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <h2 id="ship-to" className="h-heading flex items-center gap-3">
                <Icon as={MapPin} size={24} />
                Delivery address.
              </h2>
              {addresses.length > 0 && addresses.length < 5 && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing("new")}>
                  <Icon as={Plus} size={16} />
                  Add address
                </button>
              )}
            </div>
            {addresses.length ? (
              <fieldset className={`grid gap-4 ${addresses.length > 1 ? "sm:grid-cols-2" : ""}`}>
                <legend className="sr-only">Delivery address</legend>
                {addresses.map((a) => (
                  <div key={a._id} className="relative">
                    <label className="choice h-full">
                      <span className="flex items-center gap-2 font-bold">
                        <input type="radio" name="address" value={a._id} checked={addressId === a._id} onChange={() => setAddressId(a._id)} className="size-5" />
                        {a.city}
                        {a.isDefault && <span className="tag tag--neutral ml-auto mr-4">Default</span>}
                      </span>
                      <span className="pl-7">{a.address}, {a.state} {a.pinCode}</span>
                      <span className="pl-7 text-label">Phone {a.mobileNumber}</span>
                    </label>
                    <button type="button" className="icon-btn edit-badge absolute -top-3 -right-3" aria-label={`Edit the ${a.city} address`} onClick={() => setEditing(a)}>
                      <Icon as={PencilLine} size={16} />
                    </button>
                  </div>
                ))}
              </fieldset>
            ) : (
              <div className="flex flex-col items-center gap-4 rounded-inner border-2 border-dashed border-line p-8 text-center">
                <p className="font-bold">Add an address to deliver your order to.</p>
                <button type="button" className="btn btn--primary" onClick={() => setEditing("new")}>
                  <Icon as={Plus} size={18} />
                  Add address
                </button>
              </div>
            )}
            <AddressDialog editing={editing} onClose={() => setEditing(null)} />
          </section>

          <section className="card p-6 md:p-8 flex flex-col gap-2" aria-labelledby="items-title">
            <h2 id="items-title" className="h-heading flex items-center gap-3">
              <Icon as={ShoppingBag} size={24} />
              Items.
            </h2>
            <ul className="flex flex-col">
              {lines.map((l, i) => (
                <li key={l.variant} className={`flex items-center gap-4 py-4 border-t-2 border-dashed border-line first:border-t-0 last:pb-0 ${l.available ? "" : "opacity-50"}`}>
                  <span className="card__photo size-16 shrink-0"><PictureSlot src={l.image} tint={i} iconSize={24} /></span>
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="font-bold line-clamp-2 first-letter:uppercase">{l.name}</span>
                    <span className="text-label text-muted">{[optionText(l.optionValues), `qty ${l.quantity}`].filter(Boolean).join(", ")}</span>
                    {!l.available && <span className="tag tag--danger w-fit mt-1">Skipped: {l.message}</span>}
                  </span>
                  <span className="figure font-bold">{formatINR(l.lineTotal)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="card card--highlight p-6 md:p-8 flex flex-col gap-5 lg:sticky lg:top-24" aria-labelledby="pay-title">
          <h2 id="pay-title" className="h-heading">Summary.</h2>
          {chosen && (
            <div className="flex items-start gap-3 rounded-inner bg-surface text-ink p-4">
              <Icon as={Truck} size={20} className="mt-0.5 shrink-0" />
              <p className="min-w-0">
                <span className="block font-bold">Delivering to {chosen.city}</span>
                <span className="block text-label text-muted line-clamp-2">{chosen.address}, {chosen.state} {chosen.pinCode}</span>
              </p>
            </div>
          )}
          <dl className="flex flex-col gap-2 font-semibold">
            <Row label={`Items (${counted.reduce((n, l) => n + l.quantity, 0)})`} value={formatINR(subtotal)} />
            <Row label="Delivery for each shop" value="₹79, free over ₹500" />
          </dl>
          <hr className="border-0 border-t-2 border-dashed border-ink/30" />
          <p className="flex items-end justify-between gap-4">
            <span className="font-bold">Subtotal</span>
            <span className="font-display text-display leading-none">{formatINR(subtotal)}</span>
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
          <p className="flex items-start gap-2 text-label font-semibold">
            <Icon as={Clock} size={16} className="mt-0.5 shrink-0" />
            We keep the items for you for 30 minutes while you pay.
          </p>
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
