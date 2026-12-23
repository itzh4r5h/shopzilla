import { Link, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { MapPin, Truck, UserRound } from "lucide-react";
import { advanceSellerOrder, listSellerOrders } from "../../api/seller";
import { attempt, load, readBody } from "../../lib/actions";
import { formatDate, formatINR, nextStatus, ORDER_STATUSES, statusTag, sentence } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PictureSlot } from "../../ui/PictureSlot";
import { MarkAsButton } from "../../ui/MarkAsButton";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

const read = async ({ request }) => {
  const p = new URL(request.url).searchParams;
  return (await load(request, listSellerOrders({ status: p.get("status"), page: p.get("page"), limit: 15 }))).data;
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** Moves one order a step forward from the list (api-guide §9), as the order page does. */
export const action = async ({ request }) => {
  const { id, status } = await readBody(request);
  return attempt(request, () => advanceSellerOrder(id, status));
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonBlock className="h-12" /><SkeletonRows rows={6} className="h-16" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { orders, pagination } = data;
  const [params] = useSearchParams();
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Orders to send.</h1>
      <StatusChips options={[...ORDER_STATUSES, "cancelled"]} />
      {orders.length ? (
        <ul className="flex flex-col gap-6">
          {orders.map((o) => (
            <li key={o._id}>
              <OrderCard order={o} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Truck} title={params.get("status") ? `No ${params.get("status")} orders.` : "No orders yet."}>
          Paid orders for your products show here.
        </EmptyState>
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};

const SHOWN = 4;

const OrderCard = ({ order: o }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const next = o.status === "cancelled" ? null : nextStatus(o.status);
  const step = ORDER_STATUSES.indexOf(o.status);
  const count = o.items.reduce((n, it) => n + it.quantity, 0);
  const extra = o.items.length - SHOWN;
  const number = o._id.slice(-6);
  const busy = fetcher.state !== "idle";

  return (
    <article className={`card p-0 grid md:grid-cols-[minmax(0,1fr)_16rem] ${busy ? "opacity-70" : ""}`} aria-labelledby={`order-${o._id}`}>
      <div className="flex flex-col gap-4 p-5 md:p-7 min-w-0">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2 id={`order-${o._id}`} className="font-display text-title">
            <Link to={`/seller/orders/${o._id}`} className="text-ink no-underline hover:underline">Order #{number}</Link>
          </h2>
          <span className={`tag ${statusTag(o.status)}`}>{sentence(o.status)}</span>
          <span className="text-label text-muted md:ml-auto">Placed {formatDate(o.createdAt)}</span>
        </div>

        <p className="flex flex-wrap gap-x-6 gap-y-1 font-semibold">
          <span className="flex items-center gap-2"><Icon as={UserRound} size={16} />{o.user?.name ?? "Buyer"}</span>
          {o.shippingAddress?.city && <span className="flex items-center gap-2"><Icon as={MapPin} size={16} />{o.shippingAddress.city}</span>}
        </p>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <span className="flex items-center gap-2 shrink-0" aria-hidden="true">
            {o.items.slice(0, SHOWN).map((it, i) => (
              <span key={i} className="card__photo size-14"><PictureSlot src={it.image} tint={i} iconSize={22} /></span>
            ))}
            {extra > 0 && <span className="grid place-items-center size-14 rounded-inner bg-surface font-bold">+{extra}</span>}
          </span>
          <p className="flex-1 min-w-[12rem]">
            <span className="block font-bold">{count} {count === 1 ? "item" : "items"}</span>
            <span className="block text-label text-muted line-clamp-2">{o.items.map((it) => `${it.quantity} × ${it.name}`).join(", ")}</span>
          </p>
        </div>

        {step >= 0 && (
          <div className="grid grid-cols-6 gap-1.5" aria-hidden="true">
            {ORDER_STATUSES.map((s, i) => (
              <span key={s} className={`h-1.5 rounded-pill ${i <= step ? "bg-selected" : "bg-rule"}`} />
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col justify-between gap-4 p-5 md:p-7 border-t-2 md:border-t-0 md:border-l-2 border-dashed border-line">
        <p className="flex md:flex-col items-baseline md:items-start justify-between gap-1">
          <span className="text-label font-bold text-muted">Total</span>
          <span className="font-display text-heading leading-none">{formatINR(o.totalPrice)}</span>
        </p>
        <div className="flex flex-col gap-2">
          {next ? (
            <fetcher.Form method="post">
              <input type="hidden" name="id" value={o._id} />
              <input type="hidden" name="status" value={next} />
              <MarkAsButton status={next} block aria-busy={busy} aria-label={`Mark order ${number} as ${next}`} />
            </fetcher.Form>
          ) : (
            <p className="text-label font-semibold text-center">{o.status === "cancelled" ? "This order was cancelled." : "This order is delivered."}</p>
          )}
          <Link to={`/seller/orders/${o._id}`} className="btn btn--ghost btn--block">View order</Link>
        </div>
      </div>
    </article>
  );
};
