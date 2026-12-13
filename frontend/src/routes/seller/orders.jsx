import { Link, useLoaderData, useSearchParams } from "react-router";
import { Truck } from "lucide-react";
import { listSellerOrders } from "../../api/seller";
import { load } from "../../lib/actions";
import { formatDate, formatINR, ORDER_STATUSES, statusTag, sentence } from "../../lib/format";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";

export const loader = async ({ request }) => {
  const p = new URL(request.url).searchParams;
  return (await load(request, listSellerOrders({ status: p.get("status"), page: p.get("page"), limit: 15 }))).data;
};

export const Component = () => {
  const { orders, pagination } = useLoaderData();
  const [params] = useSearchParams();
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Orders to send.</h1>
      <StatusChips options={[...ORDER_STATUSES, "cancelled"]} />
      {orders.length ? (
        <div className="card card--flat p-0 overflow-x-auto">
          <table className="table min-w-[40rem]">
            <thead>
              <tr><th>Order</th><th>Buyer</th><th>Items</th><th>Status</th><th className="text-right">Total</th></tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o._id}>
                  <td>
                    <Link className="link" to={`/seller/orders/${o._id}`}>#{o._id.slice(-6)}</Link>
                    <span className="block text-label text-muted">{formatDate(o.createdAt)}</span>
                  </td>
                  <td>{o.user?.name}<span className="block text-label text-muted">{o.shippingAddress?.city}</span></td>
                  <td className="max-w-[16rem]"><span className="line-clamp-2">{o.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</span></td>
                  <td><span className={`tag ${statusTag(o.status)}`}>{sentence(o.status)}</span></td>
                  <td className="text-right figure">{formatINR(o.totalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={Truck} title={params.get("status") ? `No ${params.get("status")} orders.` : "No orders yet."}>
          Paid orders for your products show here.
        </EmptyState>
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};
