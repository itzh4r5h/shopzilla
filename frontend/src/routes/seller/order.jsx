import { useFetcher, useLoaderData } from "react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { advanceSellerOrder, getSellerOrder } from "../../api/seller";
import { attempt, load, readBody } from "../../lib/actions";
import { formatDate, formatINR, nextStatus, optionText, statusTag, sentence } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { OrderTimeline } from "../../ui/OrderTimeline";

export const loader = async ({ params, request }) => (await load(request, getSellerOrder(params.id))).data.order;

/** Status only moves one step forward (api-guide §9). */
export const action = async ({ params, request }) => {
  const { status } = await readBody(request);
  return attempt(request, () => advanceSellerOrder(params.id, status));
};

export const Component = () => {
  const order = useLoaderData();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const next = order.status === "cancelled" ? null : nextStatus(order.status);
  return (
    <div className="wrap pt-6">
      <PageHeader title={`Order #${order._id.slice(-6)}.`} back="/seller/orders" backLabel="All orders">
        <span className={`tag ${statusTag(order.status)}`}>{sentence(order.status)}</span>
        {next && (
          <fetcher.Form method="post">
            <input type="hidden" name="status" value={next} />
            <button className="btn btn--primary" aria-busy={fetcher.state !== "idle"}>
              Change status to {next}
              <Icon as={ArrowRight} size={18} />
            </button>
          </fetcher.Form>
        )}
      </PageHeader>
      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-8 items-start">
        <section className="card card--flat p-0 overflow-x-auto">
          <table className="table">
            <thead><tr><th>Item</th><th>SKU</th><th className="text-right">Qty</th><th className="text-right">Price</th></tr></thead>
            <tbody>
              {order.items.map((it) => (
                <tr key={it.variant}>
                  <td><span className="font-bold first-letter:uppercase block">{it.name}</span><span className="text-label text-muted">{optionText(it.optionValues)}</span></td>
                  <td className="text-label">{it.sku}</td>
                  <td className="text-right">{it.quantity}</td>
                  <td className="text-right figure">{formatINR(it.price * it.quantity)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr><td colSpan={3} className="font-bold">Delivery</td><td className="text-right">{order.shippingPrice ? formatINR(order.shippingPrice) : "Free"}</td></tr>
              <tr><td colSpan={3} className="font-bold">Commission (10%)</td><td className="text-right">− {formatINR(order.commission)}</td></tr>
              <tr><td colSpan={3} className="font-bold text-ink">You receive</td><td className="text-right font-display text-title">{formatINR(order.sellerEarnings)}</td></tr>
            </tfoot>
          </table>
        </section>
        <aside className="flex flex-col gap-6">
          <section className="card card--highlight flex flex-col gap-2">
            <h2 className="font-display text-title flex items-center gap-2"><Icon as={MapPin} />Delivery address</h2>
            <p className="font-bold">{order.shippingAddress.name}</p>
            <p>{order.shippingAddress.address}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pinCode}</p>
            <p className="text-label">Phone {order.shippingAddress.mobileNumber}</p>
            <p className="text-label">Buyer {order.user?.name}, {order.user?.email}</p>
            <p className="text-label">Placed {formatDate(order.createdAt, true)}</p>
          </section>
          <section className="card flex flex-col gap-4">
            <h2 className="h-heading">Order status.</h2>
            <OrderTimeline order={order} />
          </section>
        </aside>
      </div>
    </div>
  );
};
