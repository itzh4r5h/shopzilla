import { Suspense } from "react";
import { Await, Link, useLoaderData, useSearchParams } from "react-router";
import { MapPin, PencilLine, Star } from "lucide-react";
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

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-10 items-start">
        <section className="flex flex-col gap-6">
          <h2 className="h-heading">Items.</h2>
          <ul className="flex flex-col gap-4">
            {order.items.map((it, i) => (
              <li key={it.variant} className="card flex items-center gap-4">
                <span className="card__photo size-20 shrink-0"><PictureSlot src={it.image} tint={i} iconSize={28} /></span>
                <span className="flex-1 min-w-0">
                  <Link to={`/products/${it.slug}`} className="block font-bold text-ink no-underline hover:underline line-clamp-2 first-letter:uppercase">{it.name}</Link>
                  <span className="block text-label text-muted">{[optionText(it.optionValues), `qty ${it.quantity}`].filter(Boolean).join(", ")}</span>
                  {reviews && (
                    <Suspense fallback={null}>
                      <Await resolve={reviews}>
                        {(list) => {
                          const r = list.find((x) => x.productId === it.product);
                          if (!r) return null;
                          return (
                            <Link to={`/products/${it.slug}#reviews`} className="link inline-flex items-center gap-1 text-label pt-1">
                              <Icon as={r.isReviewed ? PencilLine : Star} size={14} />
                              {r.isReviewed ? "Edit your review" : "Rate this"}
                            </Link>
                          );
                        }}
                      </Await>
                    </Suspense>
                  )}
                </span>
                <span className="figure">{formatINR(it.price * it.quantity)}</span>
              </li>
            ))}
          </ul>

          <dl className="card card--highlight -rotate-1 grid grid-cols-[1fr_auto] gap-y-2 gap-x-6 font-semibold">
            <dt>Items</dt><dd className="text-right">{formatINR(order.itemsPrice)}</dd>
            <dt>Delivery</dt><dd className="text-right">{order.shippingPrice ? formatINR(order.shippingPrice) : "Free"}</dd>
            <dt className="font-bold pt-2">Total</dt><dd className="text-right font-display text-heading pt-2">{formatINR(order.totalPrice)}</dd>
          </dl>
        </section>

        <aside className="flex flex-col gap-8">
          <section className="card flex flex-col gap-4">
            <h2 className="h-heading">Order status.</h2>
            <OrderTimeline order={order} />
            {order.cancelReason && <p className="tag tag--danger whitespace-normal">{order.cancelReason}</p>}
          </section>
          <section className="card card--flat flex flex-col gap-2">
            <h2 className="font-display text-title flex items-center gap-2"><Icon as={MapPin} />Delivery address</h2>
            <p className="font-bold text-ink">{order.shippingAddress.name}</p>
            <p>{order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pinCode}</p>
            <p className="text-label">Phone {order.shippingAddress.mobileNumber}</p>
            <p className="text-label text-muted pt-2">Placed {formatDate(order.createdAt, true)}</p>
          </section>
        </aside>
      </div>
    </div>
  );
};
