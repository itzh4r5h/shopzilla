import { useEffect, useState } from "react";
import { Form, Link, useFetcher, useLoaderData, useLocation, useSearchParams } from "react-router";
import { ChevronRight, RotateCcw, Save, Search, Store, X } from "lucide-react";
import { getSettings, listSellers, setProductLimit, updateSettings } from "../../api/admin";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { invalid } from "../../lib/validate";
import { formatINR } from "../../lib/format";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { Field } from "../../ui/Field";
import { Pagination } from "../../ui/Pagination";
import { EmptyState } from "../../ui/EmptyState";
import { Deferred } from "../../ui/Deferred";
import { SkeletonBlock, SkeletonRows } from "../../ui/Skeleton";

const read = async ({ request }) => {
  const p = Object.fromEntries(new URL(request.url).searchParams);
  const [list, settings] = await Promise.all([
    load(request, listSellers({ search: p.search, page: p.page, limit: 12 })).then((r) => r.data),
    load(request, getSettings()).then((r) => r.data.settings),
  ]);
  return { ...list, platformLimit: settings.maxProductsPerSeller };
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

/** A whole number from 0 up, or null when the text is not one. */
const wholeNumber = (text) => (/^\d+$/.test(String(text ?? "").trim()) ? Number(text) : null);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export const action = async ({ request }) => {
  const body = await readBody(request);
  switch (body.intent) {
    case "platform": {
      const limit = wholeNumber(body.limit);
      if (limit === null) return invalid("Give the limit as a whole number, 0 or more.", "platform");
      return attempt(request, () => updateSettings({ maxProductsPerSeller: limit }));
    }
    // The API changes one seller per request (api-guide §10), so a selection is one request each.
    case "selected":
    case "selected-reset": {
      const ids = [].concat(body.id ?? []);
      if (!ids.length) return invalid("Select one or more sellers.");
      const reset = body.intent === "selected-reset";
      const limit = reset ? null : wholeNumber(body.limit);
      if (!reset && limit === null) return invalid("Give the limit as a whole number, 0 or more.", "selected");
      const results = await Promise.all(ids.map((id) => attempt(request, () => setProductLimit(id, limit))));
      const failed = results.filter((r) => !r.ok);
      const done = ids.length - failed.length;
      const what = (n) => (reset ? `now ${n === 1 ? "uses" : "use"} the platform limit` : `now ${n === 1 ? "has" : "have"} a limit of ${limit}`);
      if (!failed.length) return { ok: true, message: `${plural(done, "seller", "sellers")} ${what(done)}.` };
      return {
        ok: false,
        message: `${done ? `${plural(done, "seller", "sellers")} ${what(done)}. ` : ""}${plural(failed.length, "change", "changes")} failed: ${failed[0].message}`,
      };
    }
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonBlock className="h-12" /><SkeletonRows rows={8} className="h-16" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { sellers, pagination, platformLimit } = data;
  const [params] = useSearchParams();
  const { search } = useLocation();
  const [picked, setPicked] = useState(() => new Set());
  // A new page or search shows other sellers: start the selection again.
  useEffect(() => setPicked(new Set()), [search]);

  const toggle = (id) =>
    setPicked((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allPicked = sellers.length > 0 && sellers.every((s) => picked.has(s.user._id));

  return (
    <div className="wrap flex flex-col gap-6 pt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="h-section">Sellers.</h1>
        <Form role="search" className="relative w-full sm:w-auto sm:min-w-[14rem]">
          <label htmlFor="seller-q" className="sr-only">Search shops</label>
          <Icon as={Search} size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input id="seller-q" name="search" type="search" defaultValue={params.get("search") ?? ""} placeholder="Shop name" className="input input--pill h-9 pl-9" />
        </Form>
      </div>

      <PlatformLimit limit={platformLimit} />

      {sellers.length ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="chip">
              <input
                type="checkbox"
                className="sr-only"
                checked={allPicked}
                onChange={() => setPicked(allPicked ? new Set() : new Set(sellers.map((s) => s.user._id)))}
              />
              Select all on this page
            </label>
            <p className="text-label text-muted">Select sellers to give them their own limit.</p>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {sellers.map((s, i) => (
              <SellerCard key={s._id} shop={s} tone={["card--primary", "card--highlight", "", "card--inverse"][i % 4]} picked={picked.has(s.user._id)} onToggle={() => toggle(s.user._id)} />
            ))}
          </ul>
        </>
      ) : (
        <EmptyState icon={Store} title="There are no sellers." />
      )}
      <Pagination totalPages={pagination?.totalPages} page={pagination?.page} />

      {picked.size > 0 && <SelectionBar ids={[...picked]} platformLimit={platformLimit} onDone={() => setPicked(new Set())} />}
    </div>
  );
};

/** The limit every seller gets, unless an admin gave them their own. */
const PlatformLimit = ({ limit }) => {
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  return (
    <fetcher.Form method="post" className="card card--primary flex flex-wrap items-end gap-x-6 gap-y-4" key={limit}>
      <div className="flex-1 min-w-64 flex flex-col gap-1">
        <h2 className="h-heading">Product limit for all sellers.</h2>
        <p className="text-label">Each seller can have {plural(limit, "product", "products")}, including drafts and archived products. A seller with their own limit keeps it.</p>
      </div>
      <Field
        label="Products per seller"
        name="limit"
        type="number"
        min="0"
        step="1"
        required
        defaultValue={limit}
        className="w-44"
        error={result?.field === "platform" ? result.message : undefined}
      />
      <button name="intent" value="platform" className="btn btn--dark" aria-busy={fetcher.state !== "idle"}>
        <Icon as={Save} size={18} />
        Save
      </button>
    </fetcher.Form>
  );
};

const SellerCard = ({ shop: s, tone, picked, onToggle }) => {
  const own = s.maxProducts !== null && s.maxProducts !== undefined;
  return (
    // The checkbox sits beside the link, not inside it: a control inside a link is invalid HTML.
    <li className="relative">
      <Link to={`/admin/sellers/${s.user._id}`} className={`card seller-card h-full flex flex-col gap-3 no-underline ${tone}`} data-selected={picked || undefined}>
        <span className="flex items-start gap-3 pr-28">
          <span className="min-w-0">
            {/* The arrow follows the name's last word, however the name wraps. */}
            <span className="block font-display text-title leading-tight">
              {s.shopName}
              <Icon as={ChevronRight} className="inline-block ml-1 align-[-0.125em]" />
            </span>
            <span className="block text-label font-semibold">{s.user.name}, {s.address.city}</span>
          </span>
        </span>
        {/* Rows like a sum on a narrow card, three columns on a wide one (.seller-figures). */}
        <span className="seller-figures">
          <span className="seller-figure">
            <span className="seller-figure__value">{formatINR(s.earnings.sales)}</span>
            <span className="seller-figure__label">sales</span>
          </span>
          <span className="seller-figure">
            <span className="seller-figure__value">{formatINR(s.earnings.commission)}</span>
            <span className="seller-figure__label">commission</span>
          </span>
          <span className="seller-figure">
            <span className="seller-figure__value">{s.products}/{s.productLimit}</span>
            <span className="seller-figure__label">
              products
              {/* The tag is pink: on the pink card it turns cream, as the Select chip is. */}
              {own && <span className={`tag seller-figure__tag ${tone === "card--highlight" ? "bg-surface text-ink" : ""}`}>Own limit</span>}
            </span>
          </span>
        </span>
      </Link>
      {/* Cream while unticked so it reads on every card colour; cobalt once ticked, like every chip. */}
      <label className={`chip absolute top-4 right-4 ${picked ? "" : "bg-surface text-ink"}`}>
        <input type="checkbox" className="sr-only" checked={picked} onChange={onToggle} aria-label={`Select ${s.shopName}`} />
        {picked ? "Selected" : "Select"}
      </label>
    </li>
  );
};

/** Pinned while sellers are selected: give them one limit, or put them back on the platform limit. */
const SelectionBar = ({ ids, platformLimit, onDone }) => {
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);
  const busy = fetcher.state !== "idle";
  return (
    <div className="sticky bottom-24 md:bottom-4 z-30" role="region" aria-label="Selected sellers">
      {/*
        Phones: the count with the clear button beside it, then the limit and Set limit, then the
        platform limit. Tablets: the limit and both buttons on one line under the count. From lg
        it is all one line. The clear button is placed in the grid's first row; it stays last in
        the source, so it is still the last stop for the keyboard.
      */}
      <fetcher.Form
        method="post"
        className="card grid grid-cols-[minmax(0,1fr)_auto_auto] sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] items-end gap-3 py-4 lg:flex lg:flex-wrap lg:gap-x-4"
      >
        {ids.map((id) => (
          <input key={id} type="hidden" name="id" value={id} />
        ))}
        <p className="font-bold self-center col-span-2 sm:col-span-3 lg:mr-auto" aria-live="polite">{plural(ids.length, "seller", "sellers")} selected</p>
        <Field
          label="Their product limit"
          name="limit"
          type="number"
          min="0"
          step="1"
          placeholder={String(platformLimit)}
          className="sm:w-44"
          error={result?.field === "selected" ? result.message : undefined}
        />
        <button name="intent" value="selected" className="btn btn--primary col-span-2 sm:col-span-1" aria-busy={busy}>
          <Icon as={Save} size={18} />
          Set limit
        </button>
        <button name="intent" value="selected-reset" formNoValidate className="btn btn--ghost col-span-3 sm:col-span-1 justify-self-start" aria-busy={busy}>
          <Icon as={RotateCcw} size={18} />
          Use the platform limit
        </button>
        <button type="button" className="icon-btn row-start-1 col-start-3 sm:col-start-4 justify-self-end self-center lg:self-auto" aria-label="Clear the selection" onClick={onDone}>
          <Icon as={X} size={20} />
        </button>
      </fetcher.Form>
    </div>
  );
};
