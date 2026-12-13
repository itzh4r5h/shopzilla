import { Link, useFetcher, useLoaderData } from "react-router";
import { PackageCheck } from "lucide-react";
import { attempt, load, readBody } from "../../lib/actions";
import { formatINR, optionText, statusTag } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { apiFor, scopeOf } from "./scope";

export const loader = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const { data } = await load(request, apiFor(request).outOfStock({ page: p.page, limit: 20 }));
  return { ...data, scope: scopeOf(request) };
};

/** Restock straight from the list: sets the variant's new total stock. */
export const action = async ({ request }) => {
  const body = await readBody(request);
  return attempt(request, () => apiFor(request).setStock(body.productId, body.variantId, Number(body.stock)));
};

export const Component = () => {
  const { variants, pagination, scope } = useLoaderData();
  const base = scope === "admin" ? "/admin/products" : "/seller/products";
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <h1 className="h-section">Out of stock.</h1>
      {variants.length ? (
        <div className="card card--flat p-0 overflow-x-auto">
          <table className="table min-w-[36rem]">
            <thead><tr><th>Product</th><th>Variant</th><th>Price</th><th>Restock</th></tr></thead>
            <tbody>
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
    <tr>
      <td>
        <Link className="link first-letter:uppercase" to={`${base}/${v.product._id}`}>{v.product.name}</Link>
        <span className={`tag ${statusTag(v.product.status)} ml-2`}>{v.product.status}</span>
      </td>
      <td>{optionText(v.optionValues) || "Single"}<span className="block text-label text-muted">{v.sku}</span></td>
      <td className="figure">{formatINR(v.price)}</td>
      <td>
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
