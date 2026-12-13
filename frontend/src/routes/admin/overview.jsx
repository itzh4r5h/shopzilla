import { Suspense } from "react";
import { Await, Link, useLoaderData } from "react-router";
import { ArrowRight } from "lucide-react";
import { listApplications, platformEarnings, totalUsers } from "../../api/admin";
import { productsApi } from "../../api/seller";
import { load, stream } from "../../lib/actions";
import { formatINR } from "../../lib/format";
import { Icon } from "../../ui/Icon";
import { Stat } from "../../ui/Stat";
import { EarningsChart } from "../../ui/EarningsChart";
import { SkeletonBlock } from "../../ui/Skeleton";

export const loader = async ({ request }) => {
  const [earnings, users, products, pending] = await Promise.all([
    load(request, platformEarnings({ by: "year" })).then((r) => r.data),
    load(request, totalUsers()).then((r) => r.data.totalUsers),
    load(request, productsApi("admin").stats()).then((r) => r.data),
    load(request, listApplications({ status: "pending", limit: 1 })).then((r) => r.data.pagination.total),
  ]);
  return { earnings, users, products, pending, monthly: stream(platformEarnings({ by: "month" })) };
};

export const Component = () => {
  const { earnings, users, products, pending, monthly } = useLoaderData();
  return (
    <div className="wrap flex flex-col gap-10 pt-6">
      <h1 className="h-section">Platform overview.</h1>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <Stat index={0} label="Total commission" value={formatINR(earnings.total.commission)} hint={`from ${formatINR(earnings.total.sales)} in sales`} />
        <Stat index={1} label="Pending applications" value={pending} hint={<Link className="link" to="/admin/applications">Show the applications</Link>} />
        <Stat index={2} label="Users" value={users} />
        <Stat index={3} label="Live products" value={products.products.active} hint={`${products.variants.outOfStock} variants out of stock`} />
      </div>
      <section className="card card--flat p-5 md:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="h-heading">Commission this year.</h2>
          <Link to="/admin/sellers" className="link inline-flex items-center gap-1">Show by seller<Icon as={ArrowRight} size={16} /></Link>
        </div>
        <Suspense fallback={<SkeletonBlock className="h-64" />}>
          <Await resolve={monthly} errorElement={<p>The earnings did not load.</p>}>{(e) => <EarningsChart earnings={e} field="commission" />}</Await>
        </Suspense>
      </section>
    </div>
  );
};
