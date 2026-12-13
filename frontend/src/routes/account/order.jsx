import { Suspense } from "react";
import { Await, Link, useLoaderData, useSearchParams } from "react-router";
import { MapPin, PencilLine, ShoppingBag, Star } from "lucide-react";
import { getOrder } from "../../api/orders";
import { getOrderReviews } from "../../api/reviews";
import { load, stream } from "../../lib/actions";
import { formatDate, formatINR, optionText, statusTag, sentence } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { PictureSlot } from "../../ui/PictureSlot";
import { OrderTimeline } from "../../ui/OrderTimeline";

/** The order loads first; whether each item is reviewed streams in. */
export const loader = async ({ params, request }) => {
  const { order } = (await load(request, getOrder(params.id))).data;
  return {
    order,
    reviews: order.status === "delivered"
      ? stream(getOrderReviews(order._id)).then((d) => d.orderedProductReviews).catch(() => [])
      : null,
  };
};

export const Component = () => {
  const { order, reviews } = useLoaderData();
  const [params] = useSearchParams();
  return (
    <div className="wrap pt-10">
      <PageHeader title={`From ${order.shopName}.`} back="/orders" backLabel="All orders">
        <span className={`tag ${statusTag(order.status)}`}>{sentence(order.status)}</span>
      </PageHeader>
      {params.get("paid") && <p role="status" className="tag tag--success mb-6">Payment received. Your order is confirmed.</p>}

      <section className="card p-6 md:p-8 flex flex-col gap-5 mb-8" aria-labelledby="status-title">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 id="status-title" className="h-heading">Order status.</h2>
          <p className="text-label text-muted">Placed {formatDate(order.createdAt, true)}</p>
        </div>
        <OrderTimeline order={order} across />
        {order.cancelReason && <p className="tag tag--danger whitespace-normal w-fit">{order.cancelReason}</p>}
      </section>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] gap-8 items-start">
        <section className="card p-6 md:p-8 flex flex-col gap-2" aria-labelledby="items-title">
          <h2 id="items-title" className="h-heading flex items-center gap-3">
            <Icon as={ShoppingBag} size={24} />
            Items.
          </h2>
          <ul className="flex flex-col">
            {order.items.map((it, i) => (
              <li key={it.variant} className="flex items-center gap-4 py-4 border-t-2 border-dashed border-line first:border-t-0 last:pb-0">
                <span className="card__photo size-16 shrink-0"><PictureSlot src={it.image} tint={i} iconSize={24} /></span>
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <Link to={`/products/${it.slug}`} className="font-bold text-ink no-underline hover:underline line-clamp-2 first-letter:uppercase">{it.name}</Link>
                  <span className="text-label text-muted">{[optionText(it.optionValues), `qty ${it.quantity}`].filter(Boolean).join(", ")}</span>
                  {reviews && (
                    <Suspense fallback={null}>
                      <Await resolve={reviews}>
                        {(list) => {
                          const r = list.find((x) => x.productId === it.product);
                          if (!r) return null;
                          return (
                            <Link to={`/products/${it.slug}#reviews`} className="link inline-flex items-center gap-1 text-label pt-1 w-fit">
                              <Icon as={r.isReviewed ? PencilLine : Star} size={14} />
                              {r.isReviewed ? "Edit your review" : "Rate this"}
                            </Link>
                          );
                        }}
                      </Await>
                    </Suspense>
                  )}
                </span>
                <span className="figure font-bold">{formatINR(it.price * it.quantity)}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="flex flex-col gap-8 lg:sticky lg:top-24">
          <section className="card card--highlight p-6 md:p-8 flex flex-col gap-5" aria-labelledby="paid-title">
            <h2 id="paid-title" className="h-heading">Summary.</h2>
            <dl className="flex flex-col gap-2 font-semibold">
              <div className="flex justify-between gap-4"><dt>Items</dt><dd className="text-right">{formatINR(order.itemsPrice)}</dd></div>
              <div className="flex justify-between gap-4"><dt>Delivery</dt><dd className="text-right">{order.shippingPrice ? formatINR(order.shippingPrice) : "Free"}</dd></div>
            </dl>
            <hr className="border-0 border-t-2 border-dashed border-ink/30" />
            <p className="flex items-end justify-between gap-4">
              <span className="font-bold">Total</span>
              <span className="font-display text-display leading-none">{formatINR(order.totalPrice)}</span>
            </p>
          </section>
          <section className="card p-6 md:p-8 flex flex-col gap-2" aria-labelledby="address-title">
            <h2 id="address-title" className="h-heading flex items-center gap-3 pb-1">
              <Icon as={MapPin} size={24} />
              Delivery address.
            </h2>
            <p className="font-bold text-ink">{order.shippingAddress.name}</p>
            <p>{order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pinCode}</p>
            <p className="text-label">Phone {order.shippingAddress.mobileNumber}</p>
          </section>
        </aside>
      </div>
    </div>
  );
};
