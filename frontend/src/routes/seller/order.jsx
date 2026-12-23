import { useFetcher, useLoaderData } from "react-router";
import { advanceSellerOrder, getSellerOrder } from "../../api/seller";
import { attempt, load, readBody } from "../../lib/actions";
import { formatINR, nextStatus, statusTag, sentence } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { PageHeader } from "../../ui/PageHeader";
import { OrderDetails } from "../../ui/OrderDetails";
import { MarkAsButton } from "../../ui/MarkAsButton";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock } from "../../ui/Skeleton";

const read = async ({ params, request }) => (await load(request, getSellerOrder(params.id))).data.order;

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** Status only moves one step forward (api-guide §9). */
export const action = async ({ params, request }) => {
  const { status } = await readBody(request);
  return attempt(request, () => advanceSellerOrder(params.id, status));
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonLines lines={2} /><SkeletonBlock className="h-80" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const order = data;
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const next = order.status === "cancelled" ? null : nextStatus(order.status);
  return (
    <div className="wrap pt-6">
      <PageHeader title={`Order #${order._id.slice(-6)}.`} back="/seller/orders" backLabel="All orders">
        <span className={`tag ${statusTag(order.status)}`}>{sentence(order.status)}</span>
      </PageHeader>
      <OrderDetails
        order={order}
        action={
          next && (
            <fetcher.Form method="post">
              <input type="hidden" name="status" value={next} />
              <MarkAsButton status={next} aria-busy={fetcher.state !== "idle"} />
            </fetcher.Form>
          )
        }
        itemNote={(it) => it.sku && <span className="text-label text-muted">SKU {it.sku}</span>}
        rows={[
          ["Items", formatINR(order.itemsPrice)],
          ["Delivery", order.shippingPrice ? formatINR(order.shippingPrice) : "Free"],
          ["Buyer paid", formatINR(order.totalPrice)],
          ["Commission (10%)", `− ${formatINR(order.commission)}`],
        ]}
        total={["You receive", formatINR(order.sellerEarnings)]}
        addressNote={order.user?.name && `Buyer ${order.user.name}`}
      />
    </div>
  );
};
