import { Link, useLoaderData, useSearchParams } from "react-router";
import { ChevronRight, Package } from "lucide-react";
import { PictureSlot } from "../../ui/PictureSlot";
import { listOrders } from "../../api/orders";
import { load } from "../../lib/actions";
import { formatDate, formatINR, ORDER_STATUSES, statusTag, sentence } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonRows } from "../../ui/Skeleton";

export const loader = ({ request }) => {
  const p = new URL(request.url).searchParams;
  return { page: load(request, listOrders({ status: p.get("status"), page: p.get("page"), limit: 10 })).then((r) => r.data) };
};

export const Component = () => {
  const { page } = useLoaderData();
  const [params] = useSearchParams();
  return (
    <div className="wrap pt-10">
      <PageHeader title="Your orders." lead={params.get("paid") ? "Payment received. Your order is confirmed." : "Each shop sends a separate order. Follow the status of each order here."} />
      <StatusChips options={[...ORDER_STATUSES, "cancelled"]} />
      <Deferred resolve={page} fallback={<div className="pt-8"><SkeletonRows rows={4} className="h-44" /></div>}>
        {(data) => <Orders {...data} />}
      </Deferred>
    </div>
  );
};

const Orders = ({ orders, pagination }) => {
  const [params] = useSearchParams();
  return (
    <>
      {orders.length ? (
        <ul className="flex flex-col gap-6 pt-8">
          {orders.map((o) => (
            <li key={o._id}>
              <OrderCard order={o} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Package} title={params.get("status") ? `No ${params.get("status")} orders.` : "No orders yet."} action={<Link to="/products" className="btn btn--primary">Find products</Link>} />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </>
  );
};

const SHOWN = 4;

const OrderCard = ({ order: o }) => {
  const count = o.items.reduce((n, it) => n + it.quantity, 0);
  const step = ORDER_STATUSES.indexOf(o.status);
  const extra = o.items.length - SHOWN;
  return (
    <Link to={`/orders/${o._id}`} className="card lift block p-0 no-underline text-ink">
      <span className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 md:px-7 pt-5 md:pt-6 pb-4">
        <span className="min-w-0">
          <span className="block font-display text-title">{o.shopName}</span>
          <span className="block text-label text-muted">Placed {formatDate(o.createdAt)}, order {o._id.slice(-6)}</span>
        </span>
        <span className={`tag ${statusTag(o.status)}`}>{sentence(o.status)}</span>
      </span>

      <span className="flex flex-wrap items-center gap-x-6 gap-y-4 px-5 md:px-7 py-4 border-t-2 border-dashed border-line">
        <span className="flex items-center gap-2 shrink-0" aria-hidden="true">
          {o.items.slice(0, SHOWN).map((it, i) => (
            <span key={i} className="card__photo size-14"><PictureSlot src={it.image} tint={i} iconSize={22} /></span>
          ))}
          {extra > 0 && <span className="grid place-items-center size-14 rounded-inner bg-surface font-bold">+{extra}</span>}
        </span>
        <span className="flex-1 min-w-[12rem]">
          <span className="block font-bold">{count} {count === 1 ? "item" : "items"}</span>
          <span className="text-label text-muted line-clamp-1">{o.items.map((it) => it.name).join(", ")}</span>
        </span>
        <span className="flex items-center gap-3 ml-auto">
          <span className="price-tag">{formatINR(o.totalPrice)}</span>
          <Icon as={ChevronRight} />
        </span>
      </span>

      {step >= 0 && (
        <span className="grid grid-cols-6 gap-1.5 px-5 md:px-7 pb-5 md:pb-6 pt-1" aria-hidden="true">
          {ORDER_STATUSES.map((s, i) => (
            <span key={s} className={`h-1.5 rounded-pill ${i <= step ? "bg-selected" : "bg-rule"}`} />
          ))}
        </span>
      )}
    </Link>
  );
};
