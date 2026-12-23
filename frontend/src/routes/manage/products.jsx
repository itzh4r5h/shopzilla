import { Form, Link, useFetcher, useLoaderData, useLocation, useSearchParams } from "react-router";
import { Archive, Eye, Package, Plus, Search, Trash2, Upload } from "lucide-react";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatINR, statusTag, sentence } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { PictureSlot } from "../../ui/PictureSlot";
import { StatusChips } from "../../ui/StatusChips";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { apiFor, scopeOf } from "./scope";
import { useUser } from "../../router/useUser";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonStats, SkeletonCards } from "../../ui/Skeleton";

const read = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const api = apiFor(request);
  const [list, stats] = await Promise.all([
    load(request, api.list({ ...p, limit: 24 })).then((r) => r.data),
    load(request, api.stats()).then((r) => r.data),
  ]);
  return { ...list, stats, scope: scopeOf(request) };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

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
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonStats /><SkeletonBlock className="h-12" /><SkeletonCards /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { products, pagination, stats, scope } = data;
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
        <Form className="relative w-full sm:w-auto sm:ml-auto sm:min-w-[14rem]" role="search">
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
        // Rows on phones and tablets (1, 2, then 3 across), photo cards from xl (4 across).
        // 24 a page fills whole rows at every count.
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 xl:gap-5">
          {products.map((p, i) => (
            <li key={p._id} className="min-w-0"><ProductTile product={p} index={i} scope={scope} /></li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Package} title="There are no products." action={canCreate ? <Link to="/seller/products/new" className="btn btn--primary">Add your first product</Link> : null} />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />
    </div>
  );
};

/**
 * One product as a card: the photo with its status on it, the name (the card's link to the editor),
 * then the price and the actions. The actions sit above the card's link, so they stay their own buttons.
 * Below xl (phones and tablets) it is a row instead: a small photo beside the details, the status
 * beside the price, and the actions in one line along the bottom.
 */
const ProductTile = ({ product: p, index, scope }) => {
  const { guard } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  const base = scope === "admin" ? "/admin/products" : "/seller/products";
  const setStatus = (status) => fetcher.submit({ intent: "status", id: p._id, status }, { method: "post" });
  const tags = (
    <>
      <span className={`tag ${statusTag(p.status)}`}>{sentence(p.status === "active" ? "live" : p.status)}</span>
      {!p.inStock && <span className="tag tag--danger">Out of stock</span>}
    </>
  );
  return (
    <article
      className={`card lift group relative h-full grid grid-cols-[6rem_minmax(0,1fr)] sm:grid-cols-[7rem_minmax(0,1fr)] grid-rows-[1fr_auto] gap-3 p-3 xl:flex xl:flex-col ${fetcher.state !== "idle" ? "opacity-60" : ""}`}
    >
      <div className="card__photo relative aspect-square self-start">
        <PictureSlot src={p.image} tint={index} iconSize={40} />
        <span className="hidden xl:flex absolute top-2 left-2 flex-wrap gap-1.5">{tags}</span>
      </div>
      <div className="flex flex-col gap-1 xl:px-1 min-w-0 flex-1">
        <span className="text-label text-muted line-clamp-1">
          {[p.brand, p.subcategory?.name, scope === "admin" && p.seller?.name].filter(Boolean).join(", ")}
        </span>
        {/* The name's link covers the whole card. */}
        <Link
          to={`${base}/${p._id}`}
          className="font-semibold leading-snug text-ink no-underline line-clamp-2 first-letter:uppercase after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-primary"
        >
          {p.name}
        </Link>
        {/* Like the shop's cards: one price, "from" when the variants differ; the range is in the editor. */}
        <span className="flex flex-wrap items-center xl:items-baseline gap-x-1.5 gap-y-1 pt-1">
          {p.priceRange?.min !== p.priceRange?.max && <span className="text-caption text-muted">from</span>}
          <span className="price-tag text-title pe-1.5 xl:pe-0">{formatINR(p.priceRange?.min)}</span>
          {/* In a row the status sits beside the price, or under it when the price is long. */}
          <span className="xl:hidden flex flex-wrap gap-1.5">{tags}</span>
        </span>
      </div>
      <fetcher.Form method="post" className="col-span-2 relative z-10 flex flex-wrap items-center gap-2 px-1 pb-1 pt-3 border-t-2 border-dashed border-line">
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
          className="icon-btn size-9 ml-auto"
          aria-label={`Delete ${p.name}`}
          onClick={guard({ title: `Delete ${p.name}?`, body: "This also deletes its variants, reviews and photos." })}
        >
          <Icon as={Trash2} size={16} />
        </button>
      </fetcher.Form>
    </article>
  );
};
