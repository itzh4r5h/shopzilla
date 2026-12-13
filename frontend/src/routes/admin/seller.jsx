import { Link, useFetcher, useLoaderData } from "react-router";
import { Package, Save } from "lucide-react";
import { listSellers, sellerEarningsFor, setProductLimit } from "../../api/admin";
import { attempt, load, readBody } from "../../lib/actions";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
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

/** `null` puts the seller back on the platform-wide limit. */
export const action = async ({ params, request }) => {
  const { maxProducts } = await readBody(request);
  return attempt(request, () => setProductLimit(params.id, maxProducts === "" ? null : Number(maxProducts)));
};

export const Component = () => {
  const { earnings, shop, id } = useLoaderData();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <div className="wrap pt-6 flex flex-col gap-10">
      <PageHeader title={shop?.shopName ?? "Seller."} back="/admin/sellers" backLabel="All sellers" lead={shop ? `${shop.user.name}, ${shop.user.email}. ${shop.description}` : undefined}>
        <Link to={`/admin/products?seller=${id}`} className="btn btn--ghost btn--sm"><Icon as={Package} size={16} />Show products</Link>
      </PageHeader>
      {shop && (
        <fetcher.Form method="post" className="card card--highlight flex flex-wrap items-end gap-4">
          <Field label="Product limit" name="maxProducts" type="number" min="0" step="1" defaultValue={shop.maxProducts ?? ""} placeholder={`Platform limit (${shop.productLimit})`} hint={`This seller has ${shop.products} products. Leave the field empty to use the platform limit.`} className="w-64" />
          <button className="btn btn--dark" aria-busy={fetcher.state !== "idle"}><Icon as={Save} size={18} />Save limit</button>
        </fetcher.Form>
      )}
      <EarningsView earnings={earnings} title="Seller earnings." />
    </div>
  );
};
