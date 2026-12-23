import { Link, useFetcher, useLoaderData } from "react-router";
import { PackageCheck } from "lucide-react";
import { attempt, load, readBody } from "../../lib/actions";
import { formatINR, optionText, statusTag } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { apiFor, scopeOf } from "./scope";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonRows } from "../../ui/Skeleton";

const read = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const { data } = await load(request, apiFor(request).outOfStock({ page: p.page, limit: 20 }));
  return { ...data, scope: scopeOf(request) };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** Restock straight from the list: sets the variant's new total stock. */
export const action = async ({ request }) => {
  const body = await readBody(request);
  return attempt(request, () => apiFor(request).setStock(body.productId, body.variantId, Number(body.stock)));
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonLines lines={2} /><SkeletonRows rows={6} className="h-16" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { variants, pagination, scope } = data;
  const base = scope === "admin" ? "/admin/products" : "/seller/products";
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Out of stock.</h1>
      {variants.length ? (
        <div className="card card--flat p-0 overflow-x-auto">
          {/* Stacked into labelled rows on phones (.table--stack); the roles keep it a table for screen readers. */}
          <table role="table" className="table table--stack md:min-w-[36rem]">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">Product</th><th role="columnheader">Variant</th><th role="columnheader">Price</th><th role="columnheader">Restock</th></tr></thead>
            <tbody role="rowgroup">
              {variants.map((v) => <Row key={v._id} v={v} base={base} />)}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon={PackageCheck} title="All variants are in stock." />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};

const Row = ({ v, base }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <tr role="row">
      <td role="cell">
        <Link className="link first-letter:uppercase" to={`${base}/${v.product._id}`}>{v.product.name}</Link>
        <span className={`tag ${statusTag(v.product.status)} ml-2`}>{v.product.status}</span>
      </td>
      <td role="cell" data-label="Variant">{optionText(v.optionValues) || "Single"}<span className="block text-label text-muted">{v.sku}</span></td>
      <td role="cell" data-label="Price" className="figure">{formatINR(v.price)}</td>
      <td role="cell" data-label="Restock">
        <fetcher.Form method="post" className="flex gap-2">
          <input type="hidden" name="productId" value={v.product._id} />
          <input type="hidden" name="variantId" value={v._id} />
          <input name="stock" type="number" min="1" required aria-label={`New stock for ${v.product.name} ${optionText(v.optionValues)}`} className="input h-9 w-20" />
          <button className="btn btn--primary btn--sm" aria-busy={fetcher.state !== "idle"}>Save</button>
        </fetcher.Form>
      </td>
    </tr>
  );
};
