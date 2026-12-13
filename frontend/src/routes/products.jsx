import { Suspense, useState } from "react";
import { Await, Form, Link, useLoaderData, useNavigation, useSearchParams, useSubmit } from "react-router";
import Drawer from "@mui/material/Drawer";
import { SearchX, SlidersHorizontal, Star, X } from "lucide-react";
import { getProductFilters, listCategories, listProducts } from "../api/catalog";
import { load, stream } from "../lib/actions";
import { formatINR } from "../lib/format";
import { Icon } from "../ui/Icon";
import { CategoryIcon } from "../ui/CategoryIcon";
import { ProductCard } from "../ui/ProductCard";
import { Pagination } from "../ui/Pagination";
import { EmptyState } from "../ui/EmptyState";
import { SkeletonLines } from "../ui/Skeleton";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price, low to high" },
  { value: "price_desc", label: "Price, high to low" },
  { value: "rating", label: "Highest rating" },
];

/** Every filter is a URL param, passed to GET /products as-is (api-guide §6). */
export const loader = async ({ request }) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const scope = { q: params.q, category: params.category, subcategory: params.subcategory };
  const { data } = await load(request, listProducts({ limit: 12, ...params }));
  return {
    result: data,
    filters: stream(getProductFilters(scope)).then((d) => d.filters),
    categories: stream(listCategories()).then((d) => d.categories),
  };
};

export const Component = () => {
  const { result, filters, categories } = useLoaderData();
  const [params] = useSearchParams();
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);
  const q = params.get("q");
  const busy = navigation.state === "loading" && navigation.location?.pathname === "/products";

  const panel = <Filters filters={filters} categories={categories} />;

  return (
    <div className="wrap pt-10">
      <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
        <div className="flex flex-col gap-2 min-w-0">
          <h1 className="text-section md:text-display">{q ? `“${q}”` : "All products."}</h1>
          <p className="text-label font-bold text-muted" aria-live="polite">
            {result.total} {result.total === 1 ? "product" : "products"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="btn btn--ghost btn--sm lg:hidden" onClick={() => setOpen(true)}>
            <Icon as={SlidersHorizontal} size={16} />
            Filters
          </button>
          <SortSelect />
        </div>
      </header>

      <Suspense fallback={null}>
        <Await resolve={categories}>{(list) => <CategoryChips categories={list} />}</Await>
      </Suspense>

      <div className="grid lg:grid-cols-[16rem_minmax(0,1fr)] gap-10 pt-8">
        {/* Stays in view while the products scroll; a long filter list scrolls inside itself. */}
        <aside
          className="hidden lg:block sticky top-24 self-start max-h-[calc(100dvh-7.5rem)] overflow-y-auto overscroll-contain p-1 -m-1"
          aria-label="Filters"
        >
          {panel}
        </aside>
        <Drawer anchor="left" open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: "min(22rem, 88vw)", p: 3 } } }}>
          <div className="flex items-center justify-between pb-4">
            <h2 className="h-heading">Filters</h2>
            <button type="button" className="icon-btn" aria-label="Close filters" onClick={() => setOpen(false)}>
              <Icon as={X} />
            </button>
          </div>
          {panel}
        </Drawer>

        <section aria-label="Products" aria-busy={busy} className={busy ? "opacity-60 transition-opacity" : ""}>
          {result.products.length ? (
            <ul className="grid grid-cols-2 md:grid-cols-3 gap-6 md:gap-8">
              {result.products.map((p, i) => (
                <li key={p._id} className="min-w-0">
                  <ProductCard product={p} index={i} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={SearchX}
              title="No products match your search."
              action={<Link to="/products" className="btn btn--primary">Remove filters</Link>}
            >
              Remove some filters or use a different word.
            </EmptyState>
          )}
          <Pagination totalPages={result.totalPages} page={result.page} />
        </section>
      </div>
    </div>
  );
};

/** Changing a URL param resets the page, keeps the rest. */
const useParamSetter = () => {
  const [params, setParams] = useSearchParams();
  return (changes) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === undefined || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    setParams(next);
  };
};

const SortSelect = () => {
  const [params] = useSearchParams();
  const set = useParamSetter();
  return (
    <label className="flex items-center gap-2">
      <span className="sr-only">Sort by</span>
      <select
        className="input input--pill btn--sm h-9 pr-8 font-bold text-label w-auto"
        value={params.get("sort") ?? "newest"}
        onChange={(e) => set({ sort: e.target.value })}
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
    </label>
  );
};

const CategoryChips = ({ categories }) => {
  const [params] = useSearchParams();
  const set = useParamSetter();
  const current = params.get("category");
  const top = categories.find((c) => c._id === current);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 overflow-x-auto p-1 pb-2 -m-1 -mb-2" role="group" aria-label="Category">
        <button type="button" className="chip" aria-pressed={!current} onClick={() => set({ category: null, subcategory: null })}>
          All
        </button>
        {categories.map((c) => (
          <button
            key={c._id}
            type="button"
            className="chip"
            aria-pressed={current === c._id}
            onClick={() => set({ category: c._id, subcategory: null })}
          >
            <CategoryIcon name={c.icon} size={16} />
            {c.name}
          </button>
        ))}
      </div>
      {top?.subcategories?.length > 0 && (
        <div className="flex gap-2 overflow-x-auto p-1 pb-2 -m-1 -mb-2" role="group" aria-label={`${top.name} subcategories`}>
          {top.subcategories.map((s) => (
            <button
              key={s._id}
              type="button"
              className="chip"
              aria-pressed={params.get("subcategory") === s._id}
              onClick={() => set({ subcategory: params.get("subcategory") === s._id ? null : s._id })}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/** The filter panel: a GET form, submitted on every change. */
const Filters = ({ filters }) => {
  const [params] = useSearchParams();
  const submit = useSubmit();
  const listOf = (key) => (params.get(key) ?? "").split(",").filter(Boolean);

  // Multi-value params (brand=Nike,Puma) are joined before submitting.
  const onChange = (e) => {
    const form = e.currentTarget;
    const data = new FormData(form);
    const out = new URLSearchParams();
    for (const key of ["q", "category", "subcategory", "sort"]) if (params.get(key)) out.set(key, params.get(key));
    const multi = {};
    for (const [k, v] of data.entries()) {
      if (!v) continue;
      if (k === "brand" || k.startsWith("spec.") || k.startsWith("option.")) (multi[k] ??= []).push(v);
      else out.set(k, v);
    }
    for (const [k, vs] of Object.entries(multi)) out.set(k, vs.join(","));
    submit(out, { method: "get", action: "/products", replace: true });
  };

  return (
    <Suspense fallback={<SkeletonLines lines={8} />}>
      <Await resolve={filters} errorElement={<p>The filters did not load.</p>}>
        {(f) => (
          <Form key={params.toString()} onChange={onChange} onSubmit={(e) => (e.preventDefault(), onChange(e))} className="flex flex-col gap-8">
            <fieldset className="flex flex-col gap-3">
              <legend className="font-display text-title pb-2">Price</legend>
              <div className="grid grid-cols-2 gap-3">
                <label className="field">
                  <span className="field__label">From</span>
                  <input className="input" type="number" name="minPrice" min="0" inputMode="numeric" placeholder={formatINR(f.price.min)} defaultValue={params.get("minPrice") ?? ""} />
                </label>
                <label className="field">
                  <span className="field__label">To</span>
                  <input className="input" type="number" name="maxPrice" min="0" inputMode="numeric" placeholder={formatINR(f.price.max)} defaultValue={params.get("maxPrice") ?? ""} />
                </label>
              </div>
            </fieldset>

            <label className="flex items-center gap-3 font-bold cursor-pointer">
              <input type="checkbox" name="inStock" value="true" defaultChecked={params.get("inStock") === "true"} className="size-5 accent-[var(--sz-color-primary)]" />
              In stock only
            </label>

            <fieldset className="flex flex-col gap-3">
              <legend className="font-display text-title pb-2">Rating</legend>
              <div className="flex flex-wrap gap-2">
                {[4, 3].map((r) => (
                  <label key={r} className="chip" aria-label={`${r} stars and up`}>
                    <input type="radio" name="rating" value={r} defaultChecked={params.get("rating") === String(r)} className="sr-only" />
                    <Icon as={Star} size={16} fill="currentColor" />
                    {r}+
                  </label>
                ))}
              </div>
            </fieldset>

            {f.brands.length > 0 && (
              <CheckList legend="Brand" name="brand" items={f.brands} chosen={listOf("brand")} />
            )}
            {f.options.map((o) => (
              <CheckList key={o.name} legend={o.name} name={`option.${o.name}`} items={o.values} chosen={listOf(`option.${o.name}`)} />
            ))}
            {f.specs.filter((s) => s.values.length).map((s) => (
              <CheckList key={s.name} legend={s.unit ? `${s.name} (${s.unit})` : s.name} name={`spec.${s.name}`} items={s.values} chosen={listOf(`spec.${s.name}`)} />
            ))}

            <Link to={`/products${params.get("q") ? `?q=${encodeURIComponent(params.get("q"))}` : ""}`} className="link w-fit">
              Remove filters
            </Link>
          </Form>
        )}
      </Await>
    </Suspense>
  );
};

const CheckList = ({ legend, name, items, chosen }) => (
  <fieldset className="flex flex-col gap-2">
    <legend className="font-display text-title pb-2">{legend}</legend>
    {items.map(({ value, count }) => (
      <label key={value} className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" name={name} value={value} defaultChecked={chosen.includes(value)} className="size-5 accent-[var(--sz-color-primary)]" />
        <span className="flex-1 first-letter:uppercase">{value === "true" ? "Yes" : value === "false" ? "No" : value}</span>
        <span className="text-label text-muted">{count}</span>
      </label>
    ))}
  </fieldset>
);
