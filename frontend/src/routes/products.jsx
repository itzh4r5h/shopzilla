import { useState } from "react";
import { Form, Link, useLoaderData, useNavigation, useSearchParams, useSubmit } from "react-router";
import Drawer from "@mui/material/Drawer";
import { ArrowLeft, SearchX, SlidersHorizontal, Star, X } from "lucide-react";
import { getProductFilters, listCategories, listProducts } from "../api/catalog";
import { load, stream } from "../lib/actions";
import { formatINR } from "../lib/format";
import { Icon } from "../ui/Icon";
import { Select } from "../ui/Select";
import { CategoryIcon } from "../ui/CategoryIcon";
import { ProductCard } from "../ui/ProductCard";
import { Pagination } from "../ui/Pagination";
import { EmptyState } from "../ui/EmptyState";
import { SkeletonCards, SkeletonLines } from "../ui/Skeleton";
import { Deferred } from "../ui/Deferred";
import { absoluteUrl, breadcrumbs, snippet } from "../lib/seo";

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price, low to high" },
  { value: "price_desc", label: "Price, high to low" },
  { value: "rating", label: "Highest rating" },
];

/**
 * A category or subcategory listing is its own page in search results; the address keeps only
 * those and the page number, so sorted and filtered copies count as the same page. Search
 * results and empty listings stay out of the index.
 */
export const handle = {
  seo: async ({ data, location }) => {
    if (!data) return null;
    const params = new URLSearchParams(location.search);
    const q = params.get("q")?.trim();
    const page = Math.max(1, Number(params.get("page")) || 1);
    const { products = [], pagination } = (await data.result.catch(() => null)) ?? {};
    if (q) return { title: `Results for "${snippet(q, 60)}"`, description: `Products that match "${snippet(q, 60)}" on ShopZilla.`, noindex: true };

    const categories = await data.categories.catch(() => []);
    const category = categories.find((c) => c._id === params.get("category"));
    const subcategory = category?.subcategories?.find((s) => s._id === params.get("subcategory"));
    const unknown = (params.get("category") && !category) || (params.get("subcategory") && !subcategory);

    const canonical = new URLSearchParams();
    if (category) canonical.set("category", category._id);
    if (subcategory) canonical.set("subcategory", subcategory._id);
    if (page > 1) canonical.set("page", String(page));
    const path = `/products${canonical.size ? `?${canonical}` : ""}`;

    const name = subcategory?.name ?? category?.name;
    const title = `${name ?? "All products"}${page > 1 ? `, page ${page}` : ""}`;
    const description = name
      ? `Shop ${name} from independent shops on ShopZilla${category && subcategory ? `, in ${category.name}` : ""}. ${pagination?.total ?? products.length} products, one cart and free shipping over ₹500.`
      : `Browse every product on ShopZilla: phones, fashion, home, grocery and more from independent shops across India.`;

    const trail = [["Home", "/"], ["All products", "/products"]];
    if (category) trail.push([category.name, `/products?category=${category._id}`]);
    if (subcategory) trail.push([subcategory.name, `/products?category=${category._id}&subcategory=${subcategory._id}`]);

    return {
      title,
      description,
      path,
      noindex: Boolean(unknown) || products.length === 0,
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            name: title,
            url: absoluteUrl(path),
            mainEntity: {
              "@type": "ItemList",
              itemListElement: products.map((p, i) => ({
                "@type": "ListItem",
                position: (page - 1) * (pagination?.limit ?? products.length) + i + 1,
                url: absoluteUrl(`/products/${p.slug}`),
                name: p.name,
              })),
            },
          },
          breadcrumbs(trail),
        ],
      },
    };
  },
};

/**
 * Every filter is a URL param, passed to GET /products as-is (api-guide §6). Nothing is awaited,
 * so the page (header, sort, filters) opens at once and the results stream in (ui/Deferred).
 */
export const loader = ({ request }) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const scope = { q: params.q, category: params.category, subcategory: params.subcategory };
  return {
    result: load(request, listProducts({ limit: 12, ...params })).then((r) => r.data),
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
          <h1 className="text-section md:text-display">
            {q ? (
              `“${q}”`
            ) : (
              <Deferred resolve={categories} resetOn="path" fallback="All products." errorElement="All products.">{(list) => titleFor(list, params)}</Deferred>
            )}
          </h1>
          <p className="text-label font-bold text-muted" aria-live="polite">
            <Deferred resolve={result} fallback={<span className="skeleton inline-block h-4 w-24 align-middle" />}>
              {({ pagination }) => `${pagination?.total} ${pagination?.total === 1 ? "product" : "products"}`}
            </Deferred>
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

      <div className="grid grid-cols-1 lg:grid-cols-[16rem_minmax(0,1fr)] gap-10 pt-2">
        {/*
          Stays in view while the products scroll, so a filter is always one click away.
          Taller than the screen, it scrolls on its own; its padding keeps focus rings inside.
        */}
        <aside
          className="filter-rail hidden lg:block sticky top-24 self-start max-h-[calc(100dvh-7rem)] overflow-y-auto overscroll-contain p-2 -m-2 pb-6"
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
          <Deferred resolve={result} fallback={<SkeletonCards count={6} className={GRID} />}>
            {(result) => <Results result={result} />}
          </Deferred>
        </section>
      </div>
    </div>
  );
};

const GRID = "grid grid-cols-2 md:grid-cols-3 gap-6 md:gap-8";

const Results = ({ result }) => (
  <>
    {result.products.length ? (
      <ul className={GRID}>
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
    <Pagination totalPages={result.pagination?.totalPages} page={result.pagination?.page} />
  </>
);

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
  return <Select label="Sort by" value={params.get("sort") ?? "newest"} options={SORTS} onChange={(sort) => set({ sort })} />;
};

/** "Footwear." or "Women's Heels & Wedges.": the page's title from the chosen category. */
const titleFor = (categories, params) => {
  const top = categories.find((c) => c._id === params.get("category"));
  const sub = top?.subcategories?.find((x) => x._id === params.get("subcategory"));
  return `${(sub ?? top)?.name ?? "All products"}.`;
};

/**
 * The category list. With none chosen it lists every category; with one chosen it shows that
 * category and its subcategories, and a way back to all of them, so the list stays short.
 */
const Categories = ({ categories }) => {
  const [params] = useSearchParams();
  const set = useParamSetter();
  const current = params.get("category");
  const top = categories.find((c) => c._id === current);
  const subId = params.get("subcategory");
  const [all, setAll] = useState(false);
  return (
    <nav aria-label="Categories" className="flex flex-col gap-1">
      <h2 className="font-display text-title pb-2">Category</h2>
      {top ? (
        <>
          <button type="button" className="pick text-label" onClick={() => set({ category: null, subcategory: null })}>
            <Icon as={ArrowLeft} size={16} />
            All categories
          </button>
          <button type="button" className="pick" aria-pressed={!subId} onClick={() => set({ subcategory: null })}>
            <CategoryIcon name={top.icon} size={18} />
            {top.name}
          </button>
          <ul className="flex flex-col gap-1 pl-4 ml-4 border-l-2 border-dashed border-line">
            {top.subcategories.map((s) => (
              <li key={s._id}>
                <button type="button" className="pick text-label" aria-pressed={subId === s._id} onClick={() => set({ subcategory: subId === s._id ? null : s._id })}>
                  {s.name}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <ul className="flex flex-col gap-1">
          {(all ? categories : categories.slice(0, SHORT)).map((c) => (
            <li key={c._id}>
              <button type="button" className="pick" onClick={() => set({ category: c._id, subcategory: null })}>
                <CategoryIcon name={c.icon} size={18} />
                {c.name}
              </button>
            </li>
          ))}
          {categories.length > SHORT && (
            <li>
              <button type="button" className="link text-label px-3 pt-1" aria-expanded={all} onClick={() => setAll((a) => !a)}>
                {all ? "Show fewer" : `Show all ${categories.length}`}
              </button>
            </li>
          )}
        </ul>
      )}
    </nav>
  );
};

/** The filter panel: a GET form, submitted on every change. */
const Filters = ({ filters, categories }) => {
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
    <div className="flex flex-col gap-8">
    <Deferred resolve={categories} resetOn="path" fallback={<SkeletonLines lines={6} />} errorElement={<p>The categories did not load.</p>}>{(list) => <Categories categories={list} />}</Deferred>
    <Deferred resolve={filters} resetOn="path" fallback={<SkeletonLines lines={8} />} errorElement={<p>The filters did not load.</p>}>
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
    </Deferred>
    </div>
  );
};

// A list longer than this shows its first few, and a button for the rest.
const SHORT = 6;

const CheckList = ({ legend, name, items, chosen }) => {
  // A chosen value further down the list keeps the list open, so it is never hidden.
  const [all, setAll] = useState(() => items.slice(SHORT).some((i) => chosen.includes(i.value)));
  const shown = all ? items : items.slice(0, SHORT);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-display text-title pb-2">{legend}</legend>
      {shown.map(({ value, count }) => (
        <label key={value} className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" name={name} value={value} defaultChecked={chosen.includes(value)} className="size-5 accent-[var(--sz-color-primary)]" />
          <span className="flex-1 first-letter:uppercase">{value === "true" ? "Yes" : value === "false" ? "No" : value}</span>
          <span className="text-label text-muted">{count}</span>
        </label>
      ))}
      {items.length > SHORT && (
        <button type="button" className="link w-fit text-label" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? "Show fewer" : `Show all ${items.length}`}
        </button>
      )}
    </fieldset>
  );
};
