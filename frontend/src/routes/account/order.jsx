import { useState } from "react";
import { useLoaderData, useSearchParams } from "react-router";
import { PencilLine, Star } from "lucide-react";
import { getOrder } from "../../api/orders";
import { deleteReview, getOrderReviews, saveReview } from "../../api/reviews";
import { attempt, load, readBody, stream, unknownIntent } from "../../lib/actions";
import { formatINR, statusTag, sentence } from "../../lib/format";
import { noteReceived } from "../../router/session";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { OrderDetails } from "../../ui/OrderDetails";
import { ReviewDialog } from "../../ui/ReviewDialog";
import { Stars } from "../../ui/Stars";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

/** The order loads first; whether each item is reviewed streams in. */
const read = async ({ params, request }) => {
  const { order } = (await load(request, getOrder(params.id))).data;
  const delivered = order.status === "delivered";
  // The backend now counts these products as received; tell the cached session too.
  if (delivered) noteReceived(order.items.map((it) => it.product));
  return {
    order,
    reviews: delivered ? stream(getOrderReviews(order._id)).then((d) => d.orderedProductReviews).catch(() => []) : null,
  };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** Reviews are written from here once the order is delivered (api-guide §6, Reviews). */
export const action = async ({ request }) => {
  const body = await readBody(request);
  switch (body.intent) {
    case "save-review":
      return attempt(request, () => saveReview(body.productId, { rating: Number(body.rating), comment: body.comment ?? "" }));
    case "delete-review":
      return attempt(request, () => deleteReview(body.productId));
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-10 flex flex-col gap-6"><SkeletonLines lines={2} /><SkeletonBlock className="h-40" /><SkeletonRows rows={3} className="h-24" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { order, reviews } = data;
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
        itemNote={(it) => reviews && <ItemReview reviews={reviews} item={it} />}
        rows={[
          ["Items", formatINR(order.itemsPrice)],
          ["Delivery", order.shippingPrice ? formatINR(order.shippingPrice) : "Free"],
        ]}
        total={["Total", formatINR(order.totalPrice)]}
      />
    </div>
  );
};

/** Under each item of a delivered order: "Rate this", or the buyer's stars and "Edit review". */
const ItemReview = ({ reviews, item }) => (
  <Deferred resolve={reviews} resetOn="path" fallback={null}>
    {(list) => {
      const entry = list.find((x) => String(x.productId) === String(item.product));
      return entry ? <ReviewControl item={item} review={entry.review} /> : null;
    }}
  </Deferred>
);

const ReviewControl = ({ item, review }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2">
      {review ? (
        <>
          <Stars value={review.rating} label={`You rated it ${review.rating} out of 5`} />
          <button type="button" className="link inline-flex items-center gap-1 text-label font-bold cursor-pointer" onClick={() => setOpen(true)}>
            <Icon as={PencilLine} size={14} />
            Edit review
          </button>
        </>
      ) : (
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOpen(true)}>
          <Icon as={Star} size={16} />
          Rate this
        </button>
      )}
      <ReviewDialog open={open} onClose={() => setOpen(false)} productId={item.product} name={item.name} image={item.image} review={review} />
    </div>
  );
};
