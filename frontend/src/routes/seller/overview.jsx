import { Link, useLoaderData } from "react-router";
import { ArrowRight, Plus } from "lucide-react";
import { productsApi, sellerEarnings, sellerOrderStats } from "../../api/seller";
import { load, stream } from "../../lib/actions";
import { formatINR, ORDER_STATUSES } from "../../lib/format";
import { userContext } from "../../router/context";
import { useUser } from "../../router/useUser";
import { Icon } from "../../ui/Icon";
import { Stat } from "../../ui/Stat";
import { EarningsChart } from "../../ui/EarningsChart";
import { SkeletonBlock, SkeletonStats } from "../../ui/Skeleton";
import { Deferred } from "../../ui/Deferred";

/** Counts load first; the earnings chart streams (sellers only; admins skip it). */
const read = async ({ request, context }) => {
  const user = context.get(userContext);
  const [products, orders] = await Promise.all([
    load(request, productsApi("seller").stats()).then((r) => r.data),
    load(request, sellerOrderStats()).then((r) => r.data),
  ]);
  return {
    products,
    orders,
    earnings: user.role === "seller" ? stream(sellerEarnings({ by: "month" })) : null,
  };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-10"><SkeletonStats /><SkeletonBlock className="h-72" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { products, orders, earnings } = data;
  const waiting = (orders.byStatus.confirmed ?? 0) + (orders.byStatus.processing ?? 0);
  const isSeller = useUser()?.role === "seller"; // only sellers create products
  return (
    <div className="wrap flex flex-col gap-10 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="h-section">Shop overview.</h1>
        {isSeller && (
          <Link to="/seller/products/new" className="btn btn--primary">
            <Icon as={Plus} size={18} />
            New product
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <Stat index={0} label="Orders to send" value={waiting} hint="confirmed or processing" />
        <Stat index={1} label="Live products" value={products.products.active} hint={`${products.products.draft} drafts`} />
        <Stat index={2} label="Sales" value={formatINR(orders.sales)} hint={`${orders.totalOrders} orders`} />
        <Stat index={3} label="Out of stock" value={products.variants.outOfStock} hint="variants" />
      </div>

      {earnings && (
        <section className="card card--flat flex flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="h-heading">This year&apos;s sales.</h2>
            <Link to="/seller/earnings" className="link inline-flex items-center gap-1">Earnings<Icon as={ArrowRight} size={16} /></Link>
          </div>
          <Deferred resolve={earnings} resetOn="path" fallback={<SkeletonBlock className="h-64" />} errorElement={<p>The earnings did not load.</p>}>{(e) => <EarningsChart earnings={e} />}</Deferred>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="h-heading">Orders by status.</h2>
        <ul className="flex flex-wrap gap-3">
          {[...ORDER_STATUSES, "cancelled"].map((s) => (
            <li key={s}>
              <Link to={`/seller/orders?status=${encodeURIComponent(s)}`} className="chip">
                <span className="first-letter:uppercase">{s}</span>
                <span className="badge">{orders.byStatus[s] ?? 0}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
