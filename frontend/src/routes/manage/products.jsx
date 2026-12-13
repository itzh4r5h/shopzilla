import { Form, Link, useFetcher, useLoaderData, useLocation, useSearchParams } from "react-router";
import { Archive, Eye, Package, Plus, Search, Trash2, Upload } from "lucide-react";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatPriceRange, statusTag, sentence } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { PictureSlot } from "../../ui/PictureSlot";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { apiFor, scopeOf } from "./scope";
import { useUser } from "../../router/useUser";

export const loader = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const api = apiFor(request);
  const [list, stats] = await Promise.all([
    load(request, api.list({ ...p, limit: 15 })).then((r) => r.data),
    load(request, api.stats()).then((r) => r.data),
  ]);
  return { ...list, stats, scope: scopeOf(request) };
};

export const action = async ({ request }) => {
  const body = await readBody(request);
  const api = apiFor(request);
  switch (body.intent) {
    case "status":
      return attempt(request, () => api.setStatus(body.id, body.status));
    case "delete":
      return attempt(request, () => api.remove(body.id));
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { products, pagination, stats, scope } = useLoaderData();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const s = stats.products;
  // Only sellers create products; an admin in the seller hub or /admin sees none of these links.
  const user = useUser();
  const canCreate = scope === "seller" && user?.role === "seller";
  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="h-section">{scope === "admin" ? "All products." : "Your products."}</h1>
        {canCreate && (
          <Link to="/seller/products/new" className="btn btn--primary">
            <Icon as={Plus} size={18} />
            New product
          </Link>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <StatusChips
          allLabel={`All ${s.total}`}
          options={[
            { value: "active", label: `Live ${s.active}` },
            { value: "draft", label: `Drafts ${s.draft}` },
            { value: "archived", label: `Archived ${s.archived}` },
          ]}
        />
        <Form className="relative ml-auto min-w-[14rem]" role="search">
          {params.get("status") && <input type="hidden" name="status" value={params.get("status")} />}
          {params.get("seller") && <input type="hidden" name="seller" value={params.get("seller")} />}
          <label htmlFor="product-q" className="sr-only">Search products</label>
          <Icon as={Search} size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="product-q" name="q" type="search" defaultValue={params.get("q") ?? ""} placeholder="Name or brand" className="input input--pill h-9 pl-9" />
        </Form>
      </div>
      {params.get("seller") && (
        <p className="text-label font-bold">One seller&apos;s products. <Link className="link" to={pathname}>Show everyone&apos;s</Link></p>
      )}

      {products.length ? (
        <ul className="flex flex-col gap-3">
          {products.map((p, i) => (
            <li key={p._id}><ProductRow product={p} index={i} scope={scope} /></li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Package} title="There are no products." action={canCreate ? <Link to="/seller/products/new" className="btn btn--primary">Add your first product</Link> : null} />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};

const ProductRow = ({ product: p, index, scope }) => {
  const { guard } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const base = scope === "admin" ? "/admin/products" : "/seller/products";
  const setStatus = (status) => fetcher.submit({ intent: "status", id: p._id, status }, { method: "post" });
  return (
    <article className={`card card--flat grid grid-cols-[4rem_minmax(0,1fr)] sm:grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-4 ${fetcher.state !== "idle" ? "opacity-60" : ""}`}>
      <span className="card__photo size-16"><PictureSlot src={p.image} tint={index} iconSize={24} /></span>
      <div className="min-w-0">
        <Link to={`${base}/${p._id}`} className="font-bold text-ink no-underline hover:underline line-clamp-1 first-letter:uppercase">{p.name}</Link>
        <p className="text-label text-muted line-clamp-1">
          {[p.brand, p.subcategory?.name, scope === "admin" && p.seller?.name].filter(Boolean).join(", ")}
        </p>
        <p className="flex flex-wrap items-center gap-2 pt-1">
          <span className={`tag ${statusTag(p.status)}`}>{sentence(p.status === "active" ? "live" : p.status)}</span>
          {!p.inStock && <span className="tag tag--danger">Out of stock</span>}
          <span className="text-label font-bold">{formatPriceRange(p.priceRange)}</span>
        </p>
      </div>
      <fetcher.Form method="post" className="flex gap-2 col-span-2 sm:col-span-1 justify-end">
        <input type="hidden" name="id" value={p._id} />
        {p.status === "active" ? (
          <>
            <Link to={`/products/${p.slug}`} className="icon-btn size-9" aria-label={`See ${p.name} in the shop`}><Icon as={Eye} size={16} /></Link>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStatus("archived")}>
              <Icon as={Archive} size={16} />
              Archive
            </button>
          </>
        ) : (
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setStatus("active")}>
            <Icon as={Upload} size={16} />
            Publish
          </button>
        )}
        <button
          name="intent"
          value="delete"
          className="icon-btn size-9"
          aria-label={`Delete ${p.name}`}
          onClick={guard({ title: `Delete ${p.name}?`, body: "This also deletes its variants, reviews and photos." })}
        >
          <Icon as={Trash2} size={16} />
        </button>
      </fetcher.Form>
    </article>
  );
};
