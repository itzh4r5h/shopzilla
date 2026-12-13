import { Link, useLoaderData } from "react-router";
import { Package } from "lucide-react";
import { listSellers, sellerEarningsFor } from "../../api/admin";
import { load } from "../../lib/actions";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { EarningsView } from "../../ui/EarningsView";

export const loader = async ({ params, request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const [earnings, list] = await Promise.all([
    load(request, sellerEarningsFor(params.id, { by: p.by ?? "month", year: p.year, month: p.month })).then((r) => r.data),
    load(request, listSellers({ limit: 50 })).then((r) => r.data.sellers),
  ]);
  const shop = list.find((s) => s.user._id === params.id) ?? null;
  return { earnings, shop, id: params.id };
};

export const Component = () => {
  const { earnings, shop, id } = useLoaderData();
  return (
    <div className="wrap pt-6 flex flex-col gap-10">
      <PageHeader title={shop?.shopName ?? "Seller."} back="/admin/sellers" backLabel="All sellers" lead={shop ? `${shop.user.name}, ${shop.user.email}.` : undefined}>
        <Link to={`/admin/products?seller=${id}`} className="btn btn--ghost btn--sm"><Icon as={Package} size={16} />Show products</Link>
      </PageHeader>
      <EarningsView earnings={earnings} title="Seller earnings." />
    </div>
  );
};
