import { Link, useLoaderData } from "react-router";
import { Package } from "lucide-react";
import { listSellers, sellerEarningsFor } from "../../api/admin";
import { load } from "../../lib/actions";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { EarningsView } from "../../ui/EarningsView";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock, SkeletonStats } from "../../ui/Skeleton";

const read = async ({ params, request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const [earnings, list] = await Promise.all([
    load(request, sellerEarningsFor(params.id, { by: p.by ?? "month", year: p.year, month: p.month })).then((r) => r.data),
    load(request, listSellers({ limit: 50 })).then((r) => r.data.sellers),
  ]);
  const shop = list.find((s) => s.user._id === params.id) ?? null;
  return { earnings, shop, id: params.id };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-10"><SkeletonLines lines={2} /><SkeletonStats /><SkeletonBlock className="h-72" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { earnings, shop, id } = data;
  return (
    <div className="wrap pt-6 flex flex-col gap-10">
      <PageHeader title={shop?.shopName ?? "Seller."} back="/admin/sellers" backLabel="All sellers" lead={shop ? `${shop.user.name}, ${shop.user.email}.` : undefined}>
        <Link to={`/admin/products?seller=${id}`} className="btn btn--ghost btn--sm"><Icon as={Package} size={16} />Show products</Link>
      </PageHeader>
      <EarningsView earnings={earnings} title="Seller earnings." />
    </div>
  );
};
