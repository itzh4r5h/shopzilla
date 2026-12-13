import { Link, useLoaderData, useSearchParams } from "react-router";
import { ChevronRight, Package } from "lucide-react";
import { listOrders } from "../../api/orders";
import { load } from "../../lib/actions";
import { formatDate, formatINR, ORDER_STATUSES, statusTag, sentence } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";

export const loader = async ({ request }) => {
  const p = new URL(request.url).searchParams;
  return (await load(request, listOrders({ status: p.get("status"), page: p.get("page"), limit: 10 }))).data;
};

export const Component = () => {
  const { orders, pagination } = useLoaderData();
  const [params] = useSearchParams();
  return (
    <div className="wrap pt-10">
      <PageHeader title="Your orders." lead={params.get("paid") ? "Payment received. Your order is confirmed." : "Each shop sends a separate order. Follow the status of each order here."} />
      <StatusChips options={[...ORDER_STATUSES, "cancelled"]} />
      {orders.length ? (
        <ul className="flex flex-col gap-5 pt-8">
          {orders.map((o, i) => (
            <li key={o._id}>
              <Link to={`/orders/${o._id}`} className={`card lift flex flex-wrap items-center gap-x-6 gap-y-3 no-underline text-ink ${i % 2 ? "tilt-r" : "tilt-l"}`}>
                <span className="flex-1 min-w-[12rem]">
                  <span className="block font-display text-title">{o.shopName}</span>
                  <span className="block text-label text-muted">{formatDate(o.createdAt)}, order {o._id.slice(-6)}</span>
                  <span className="block pt-2 line-clamp-1">{o.items.map((it) => `${it.quantity} × ${it.name}`).join(", ")}</span>
                </span>
                <span className={`tag ${statusTag(o.status)}`}>{sentence(o.status)}</span>
                <span className="price-tag">{formatINR(o.totalPrice)}</span>
                <Icon as={ChevronRight} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Package} title={params.get("status") ? `No ${params.get("status")} orders.` : "No orders yet."} action={<Link to="/products" className="btn btn--primary">Find products</Link>} />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};
