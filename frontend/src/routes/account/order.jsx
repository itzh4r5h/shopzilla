import { Suspense } from "react";
import { Await, Link, useLoaderData, useSearchParams } from "react-router";
import { PencilLine, Star } from "lucide-react";
import { getOrder } from "../../api/orders";
import { getOrderReviews } from "../../api/reviews";
import { load, stream } from "../../lib/actions";
import { formatINR, statusTag, sentence } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { OrderDetails } from "../../ui/OrderDetails";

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
      <OrderDetails
        order={order}
        itemLink={(it) => `/products/${it.slug}`}
        itemNote={(it) => reviews && <ReviewLink reviews={reviews} item={it} />}
        rows={[
          ["Items", formatINR(order.itemsPrice)],
          ["Delivery", order.shippingPrice ? formatINR(order.shippingPrice) : "Free"],
        ]}
        total={["Total", formatINR(order.totalPrice)]}
      />
    </div>
  );
};

/** "Rate this" or "Edit your review", once the order is delivered and the reviews have loaded. */
const ReviewLink = ({ reviews, item }) => (
  <Suspense fallback={null}>
    <Await resolve={reviews}>
      {(list) => {
        const r = list.find((x) => x.productId === item.product);
        if (!r) return null;
        return (
          <Link to={`/products/${item.slug}#reviews`} className="link inline-flex items-center gap-1 text-label pt-1 w-fit">
            <Icon as={r.isReviewed ? PencilLine : Star} size={14} />
            {r.isReviewed ? "Edit your review" : "Rate this"}
          </Link>
        );
      }}
    </Await>
  </Suspense>
);
