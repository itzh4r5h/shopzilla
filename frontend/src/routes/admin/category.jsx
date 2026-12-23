import { useEffect, useState } from "react";
import { redirect, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Image as ImageIcon, Plus, Save, Trash2, X } from "lucide-react";
import { CategoryIcon } from "../../ui/CategoryIcon";
import { Dialog } from "../../ui/Dialog";
import { deleteCategory, listAdminCategories, updateCategory } from "../../api/admin";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { ApiError } from "../../api/client";
import { invalid } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { IconPicker } from "../../ui/IconPicker";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
import { Select } from "../../ui/Select";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock } from "../../ui/Skeleton";

/** `:id` may be a top category or a subcategory; both live in the admin tree. */
const read = async ({ params, request }) => {
  const tree = (await load(request, listAdminCategories())).data.categories;
  for (const top of tree) {
    if (top._id === params.id) return { category: top, parent: null };
    const sub = top.subcategories.find((s) => s._id === params.id);
    if (sub) return { category: sub, parent: top };
  }
  // Thrown while the page renders (ui/Deferred), where ErrorPage reads `status` from an ApiError.
  throw new ApiError("Category not found", 404);
};

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

const SPEC_TYPES = ["text", "number", "boolean", "select"];
// Where sellers fill a spec in (api-guide §10): once for the product, or for each variant.
const SPEC_SCOPES = [
  { value: "product", label: "Product" },
  { value: "variant", label: "Each variant" },
];
const splitValues = (text = "") => [...new Set(text.split(",").map((v) => v.trim()).filter(Boolean))];

export const action = async ({ params, request }) => {
  const { intent, ...body } = await readBody(request);
  if (intent === "delete") {
    const result = await attempt(request, () => deleteCategory(params.id));
    return result.ok ? redirect("/admin/categories") : result;
  }
  if (intent !== "save") return unknownIntent(intent);

  const name = (body.name ?? "").trim();
  if (name.length < 2 || name.length > 50) return invalid("A name must have 2 to 50 characters.", "name");
  const out = { name, icon: body.icon, isActive: Boolean(body.isActive) };

  if (body.isSub) {
    // `photos` is sent on every option: on PATCH a missing flag means false (api-guide §10).
    // The photo option has no fixed values: sellers' photos name them (src/lib/colour.js).
    const options = body.options.map((o) => ({ name: o.name.trim(), values: o.photos ? [] : splitValues(o.values), photos: Boolean(o.photos) }));
    if (options.length > 3) return invalid("A subcategory can have a maximum of 3 options.");
    if (options.some((o) => !o.name)) return invalid("Give each option a name.");
    if (options.filter((o) => o.photos).length > 1) return invalid("Only one option can have photos.");
    const specs = body.specs.map((s) => ({
      name: s.name.trim(),
      type: s.type,
      values: s.type === "select" ? splitValues(s.values) : [],
      // The API takes a unit only on number specs (api-guide §10), and only as text: an empty one is left out.
      ...(s.type === "number" && s.unit.trim() ? { unit: s.unit.trim() } : {}),
      // Always sent: on PATCH a missing scope means "product".
      scope: s.scope === "variant" ? "variant" : "product",
      required: Boolean(s.required),
      filterable: Boolean(s.filterable),
    }));
    if (specs.some((s) => !s.name)) return invalid("Give each spec a name.");
    if (specs.some((s) => s.type === "select" && !s.values.length)) return invalid("Give each select spec one or more values.");
    out.options = options;
    out.specs = specs;
  }
  return attempt(request, () => updateCategory(params.id, out));
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-6"><SkeletonLines lines={2} /><SkeletonBlock className="h-96" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { category, parent } = data;
  const [params] = useSearchParams();
  return (
    <div className="wrap pt-6">
      <PageHeader
        title={`${category.name}.`}
        back="/admin/categories"
        backLabel="All categories"
        lead={
          params.get("created")
            ? "The subcategory is ready. Add the options that buyers select and the specs that sellers give. Then save."
            : parent
              ? `This is a subcategory of ${parent.name}. Sellers put products in it.`
              : undefined
        }
      />
      <Editor key={category._id} category={category} isSub={Boolean(parent)} />
    </div>
  );
};

const blankOption = () => ({ key: crypto.randomUUID(), name: "", values: "", photos: false });
const blankSpec = () => ({ key: crypto.randomUUID(), name: "", type: "text", values: "", unit: "", scope: "product", required: false, filterable: true });

/** What the form holds, without the row keys, to tell saved from unsaved. */
const snapshot = ({ name, icon, isActive, options, specs }) =>
  JSON.stringify({ name, icon, isActive, options: options.map(({ key: _k, ...o }) => o), specs: specs.map(({ key: _k, ...s }) => s) });

const Editor = ({ category, isSub }) => {
  const { confirm } = useConfirm();
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  const remover = useFetcher();
  useActionToast(remover);

  const [name, setName] = useState(category.name);
  const [icon, setIcon] = useState(category.icon ?? "package");
  const [picking, setPicking] = useState(false);
  const [isActive, setActive] = useState(category.isActive);
  const [options, setOptions] = useState(() => (category.options ?? []).map((o) => ({ key: crypto.randomUUID(), name: o.name, values: (o.values ?? []).join(", "), photos: Boolean(o.photos) })));
  const [specs, setSpecs] = useState(() =>
    (category.specs ?? []).map((s) => ({ key: crypto.randomUUID(), name: s.name, type: s.type ?? "text", values: (s.values ?? []).join(", "), unit: s.unit ?? "", scope: s.scope ?? "product", required: Boolean(s.required), filterable: s.filterable !== false }))
  );
  // The row just added: its first field takes focus, which also scrolls it into view.
  const [fresh, setFresh] = useState(null);
  // Then bring the whole new row, and the add button under it, into view above the save bar.
  useEffect(() => {
    if (fresh) document.activeElement?.closest("section")?.querySelector(".add-row")?.scrollIntoView({ block: "nearest" });
  }, [fresh]);

  const current = snapshot({ name, icon, isActive, options, specs });
  const [saved, setSaved] = useState(current);
  const dirty = current !== saved;
  useEffect(() => {
    if (fetcher.state === "idle" && fetcher.data?.ok) setSaved(current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetcher.state, fetcher.data]);

  const edit = (setList, key, patch) => setList((list) => list.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const drop = (setList, key) => setList((list) => list.filter((x) => x.key !== key));
  const add = (setList, blank) => {
    const row = blank();
    setFresh(row.key);
    setList((list) => [...list, row]);
  };

  const save = (e) => {
    e.preventDefault();
    fetcher.submit({ intent: "save", isSub, name, icon, isActive, options, specs }, { method: "post", encType: "application/json" });
  };

  return (
    // scroll-mb keeps a focused field clear of the sticky save bar.
    <form onSubmit={save} className="flex flex-col gap-8 [&_input]:scroll-mb-32">
      <section className="card flex flex-wrap items-end gap-x-6 gap-y-4">
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={50} className="flex-1 min-w-56" error={result?.field === "name" ? result.message : undefined} />
        <div className="field">
          <span className="field__label">Icon</span>
          <button type="button" className="btn btn--ghost" onClick={() => setPicking(true)}>
            <CategoryIcon name={icon} size={24} />
            Change icon
          </button>
        </div>
        <label className="chip cursor-pointer mb-1.5">
          <input type="checkbox" className="sr-only" checked={isActive} onChange={(e) => setActive(e.target.checked)} />
          {isActive ? "Shown to buyers" : "Hidden from buyers"}
        </label>
      </section>

      <Dialog open={picking} onClose={() => setPicking(false)} title="Choose an icon." wide>
        <div className="flex flex-col gap-5 min-h-0">
          <IconPicker defaultValue={icon} onChange={setIcon} name="icon-choice" />
          <button type="button" className="btn btn--primary self-start" onClick={() => setPicking(false)}>Use this icon</button>
        </div>
      </Dialog>

      {isSub && (
        <>
          <section className="flex flex-col gap-4" aria-labelledby="options-title">
            <div>
              <h2 id="options-title" className="h-heading flex items-center gap-3">Options. <span className="tag">{options.length} of 3</span></h2>
              <p className="text-label text-muted">Options are the choices that a buyer selects, for example size or colour. Each combination is a variant. Give one option photos, usually colour: sellers add photos for each of its values, and buyers pick a value by its photo.</p>
            </div>
            {options.map((o) => (
              <div key={o.key} className="card card--flat grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-4 items-start">
                <Field label="Option" value={o.name} onChange={(e) => edit(setOptions, o.key, { name: e.target.value })} placeholder="Size" required autoFocus={o.key === fresh} />
                {o.photos ? (
                  <div className="field">
                    <span className="field__label">Values</span>
                    <p className="text-label text-muted sm:pt-2">Named from each seller's photos, for example Navy or Olive.</p>
                  </div>
                ) : (
                  <Field label="Values" value={o.values} onChange={(e) => edit(setOptions, o.key, { values: e.target.value })} placeholder="S, M, L" hint="Use commas between values. Sellers can add more values." />
                )}
                <button type="button" className="icon-btn size-10 sm:mt-7" aria-label={`Remove option ${o.name || ""}`} onClick={() => drop(setOptions, o.key)}><Icon as={X} size={18} /></button>
                <div className="sm:col-span-3">
                  {/* One photo option at most: turning it on here turns it off on the others. */}
                  <label className="chip cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={o.photos}
                      onChange={(e) => setOptions((list) => list.map((x) => ({ ...x, photos: x.key === o.key ? e.target.checked : e.target.checked ? false : x.photos })))}
                    />
                    <Icon as={ImageIcon} size={16} />
                    Has photos
                  </label>
                </div>
              </div>
            ))}
            {options.length < 3 ? (
              <button type="button" className="add-row" onClick={() => add(setOptions, blankOption)}>
                <Icon as={Plus} size={18} />
                {options.length ? "Add another option" : "Add an option"}
              </button>
            ) : (
              <p className="text-label text-muted">You have the maximum of 3 options.</p>
            )}
            {options.length === 0 && <p className="text-label text-muted">With no options, each product in this subcategory has one variant only.</p>}
          </section>

          <section className="flex flex-col gap-4" aria-labelledby="specs-title">
            <div>
              <h2 id="specs-title" className="h-heading flex items-center gap-3">Specs. <span className="tag">{specs.length}</span></h2>
              <p className="text-label text-muted">Specs are facts that sellers give, for example material or battery life. Buyers can filter by the filterable specs. Set a spec on each variant when its value can change with the options, for example weight for each storage size.</p>
            </div>
            {specs.map((s) => (
              <div key={s.key} className="card card--flat grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_9rem_11.5rem_minmax(0,1.4fr)_auto] gap-4 items-end">
                <Field label="Spec" value={s.name} onChange={(e) => edit(setSpecs, s.key, { name: e.target.value })} placeholder="Material" required autoFocus={s.key === fresh} />
                <Select field label="Type" value={s.type} options={SPEC_TYPES} onChange={(type) => edit(setSpecs, s.key, type === "number" ? { type } : { type, unit: "" })} />
                <Select field label="Set on" value={s.scope} options={SPEC_SCOPES} onChange={(scope) => edit(setSpecs, s.key, { scope })} />
                {s.type === "select" ? (
                  <Field label="Values" value={s.values} onChange={(e) => edit(setSpecs, s.key, { values: e.target.value })} placeholder="Cotton, Wool" required />
                ) : s.type === "number" ? (
                  <Field label="Unit" value={s.unit} onChange={(e) => edit(setSpecs, s.key, { unit: e.target.value })} placeholder="GB or mAh" className="lg:max-w-48" />
                ) : (
                  <div className="hidden lg:block" />
                )}
                {/* On wide screens the remove button ends the field row; on narrower ones it ends the chip row. */}
                <button type="button" className="icon-btn size-10 mb-1 hidden lg:grid" aria-label={`Remove spec ${s.name || ""}`} onClick={() => drop(setSpecs, s.key)}><Icon as={X} size={18} /></button>
                <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-5">
                  <label className="chip cursor-pointer">
                    <input type="checkbox" className="sr-only" checked={s.required} onChange={(e) => edit(setSpecs, s.key, { required: e.target.checked })} />
                    Required
                  </label>
                  <label className="chip cursor-pointer">
                    <input type="checkbox" className="sr-only" checked={s.filterable} onChange={(e) => edit(setSpecs, s.key, { filterable: e.target.checked })} />
                    Filterable
                  </label>
                  <button type="button" className="icon-btn size-10 ml-auto lg:hidden" aria-label={`Remove spec ${s.name || ""}`} onClick={() => drop(setSpecs, s.key)}><Icon as={X} size={18} /></button>
                </div>
              </div>
            ))}
            <button type="button" className="add-row" onClick={() => add(setSpecs, blankSpec)}>
              <Icon as={Plus} size={18} />
              {specs.length ? "Add another spec" : "Add a spec"}
            </button>
          </section>
        </>
      )}

      {/* Sticky, so Save is always one click away; on phones it sits above the bottom bar. */}
      <div className="sticky bottom-24 md:bottom-4 z-30">
        <div className="card flex flex-wrap items-center gap-3 py-3">
          <button className="btn btn--primary" aria-busy={fetcher.state !== "idle"}><Icon as={Save} size={18} />Save</button>
          <button
            type="button"
            className="btn btn--ghost"
            aria-busy={remover.state !== "idle"}
            onClick={async () => (await confirm({ title: `Delete ${category.name}?`, body: "You can delete a category only if it is empty. If it has products, hide it." })) && remover.submit({ intent: "delete" }, { method: "post" })}
          >
            <Icon as={Trash2} size={18} />Delete
          </button>
          {/* The status shares the row with the buttons (and wraps inside it), so on a phone the bar stays one row. */}
          <p className="text-caption sm:text-label ml-auto min-w-0 flex-1 basis-16 text-right" role="status">
            {result?.ok === false && !result.field ? <span className="field__error">{result.message}</span> : dirty ? "You have changes that are not saved." : "All changes are saved."}
          </p>
        </div>
      </div>
    </form>
  );
};
