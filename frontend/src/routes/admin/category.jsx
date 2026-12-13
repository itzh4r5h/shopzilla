import { useState } from "react";
import { data, redirect, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Plus, Save, Trash2, X } from "lucide-react";
import { deleteCategory, listAdminCategories, updateCategory } from "../../api/admin";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { invalid } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { IconPicker } from "../../ui/IconPicker";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";

/** `:id` may be a top category or a subcategory; both live in the admin tree. */
export const loader = async ({ params, request }) => {
  const tree = (await load(request, listAdminCategories())).data.categories;
  for (const top of tree) {
    if (top._id === params.id) return { category: top, parent: null };
    const sub = top.subcategories.find((s) => s._id === params.id);
    if (sub) return { category: sub, parent: top };
  }
  throw data("Category not found", { status: 404 });
};

const SPEC_TYPES = ["text", "number", "boolean", "select"];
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
    const options = body.options.map((o) => ({ name: o.name.trim(), values: splitValues(o.values) }));
    if (options.length > 3) return invalid("A subcategory can have a maximum of 3 options.");
    if (options.some((o) => !o.name)) return invalid("Give each option a name.");
    const specs = body.specs.map((s) => ({
      name: s.name.trim(),
      type: s.type,
      values: s.type === "select" ? splitValues(s.values) : [],
      unit: s.unit.trim() || null,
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
  const { category, parent } = useLoaderData();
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

const blankOption = () => ({ key: crypto.randomUUID(), name: "", values: "" });
const blankSpec = () => ({ key: crypto.randomUUID(), name: "", type: "text", values: "", unit: "", required: false, filterable: true });

const Editor = ({ category, isSub }) => {
  const fetcher = useFetcher();
  const result = useActionToast(fetcher);
  const remover = useFetcher();
  useActionToast(remover);

  const [name, setName] = useState(category.name);
  const [icon, setIcon] = useState(category.icon ?? "package");
  const [isActive, setActive] = useState(category.isActive);
  const [options, setOptions] = useState(() => (category.options ?? []).map((o) => ({ key: crypto.randomUUID(), name: o.name, values: (o.values ?? []).join(", ") })));
  const [specs, setSpecs] = useState(() =>
    (category.specs ?? []).map((s) => ({ key: crypto.randomUUID(), name: s.name, type: s.type ?? "text", values: (s.values ?? []).join(", "), unit: s.unit ?? "", required: Boolean(s.required), filterable: s.filterable !== false }))
  );

  const edit = (setList, key, patch) => setList((list) => list.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const drop = (setList, key) => setList((list) => list.filter((x) => x.key !== key));

  const save = (e) => {
    e.preventDefault();
    fetcher.submit({ intent: "save", isSub, name, icon, isActive, options, specs }, { method: "post", encType: "application/json" });
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-8">
      <section className="card grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-6 items-start">
        <div className="flex flex-col gap-5">
          <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={50} error={result?.field === "name" ? result.message : undefined} />
          <label className="chip cursor-pointer self-start">
            <input type="checkbox" className="sr-only" checked={isActive} onChange={(e) => setActive(e.target.checked)} />
            {isActive ? "Shown to buyers" : "Hidden from buyers"}
          </label>
        </div>
        <IconPicker defaultValue={icon} onChange={setIcon} name="icon-choice" />
      </section>

      {isSub && (
        <>
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="h-heading">Options.</h2>
                <p className="text-label text-muted">Options are the choices that a buyer selects, for example size or colour. Each combination is a variant. You can add a maximum of 3.</p>
              </div>
              <button type="button" className="btn btn--ghost btn--sm" disabled={options.length >= 3} onClick={() => setOptions((l) => [...l, blankOption()])}>
                <Icon as={Plus} size={16} />Add option
              </button>
            </div>
            {options.length === 0 && <p className="card card--flat text-muted">No options. Each product in this subcategory has one variant only.</p>}
            {options.map((o) => (
              <div key={o.key} className="card card--flat grid sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-4 items-start">
                <Field label="Option" value={o.name} onChange={(e) => edit(setOptions, o.key, { name: e.target.value })} placeholder="Size" required />
                <Field label="Values" value={o.values} onChange={(e) => edit(setOptions, o.key, { values: e.target.value })} placeholder="S, M, L" hint="Use commas between values. Sellers can add more values." />
                <button type="button" className="icon-btn size-10 sm:mt-7" aria-label={`Remove option ${o.name || ""}`} onClick={() => drop(setOptions, o.key)}><Icon as={X} size={18} /></button>
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="h-heading">Specs.</h2>
                <p className="text-label text-muted">Specs are facts that sellers give, for example material or battery life. Buyers can filter by the filterable specs.</p>
              </div>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSpecs((l) => [...l, blankSpec()])}>
                <Icon as={Plus} size={16} />Add spec
              </button>
            </div>
            {specs.length === 0 && <p className="card card--flat text-muted">No specs yet.</p>}
            {specs.map((s) => (
              <div key={s.key} className="card card--flat grid sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_9rem_minmax(0,1.4fr)_7rem_auto] gap-4 items-end">
                <Field label="Spec" value={s.name} onChange={(e) => edit(setSpecs, s.key, { name: e.target.value })} placeholder="Material" required />
                <Field label="Type" as="select" value={s.type} onChange={(e) => edit(setSpecs, s.key, { type: e.target.value })}>
                  {SPEC_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </Field>
                {s.type === "select" ? (
                  <Field label="Values" value={s.values} onChange={(e) => edit(setSpecs, s.key, { values: e.target.value })} placeholder="Cotton, Wool" required />
                ) : (
                  <div className="hidden lg:block" />
                )}
                <Field label="Unit" value={s.unit} onChange={(e) => edit(setSpecs, s.key, { unit: e.target.value })} placeholder={s.type === "number" ? "GB" : ""} disabled={s.type !== "number"} />
                <button type="button" className="icon-btn size-10 mb-1" aria-label={`Remove spec ${s.name || ""}`} onClick={() => drop(setSpecs, s.key)}><Icon as={X} size={18} /></button>
                <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-5">
                  <label className="chip cursor-pointer">
                    <input type="checkbox" className="sr-only" checked={s.required} onChange={(e) => edit(setSpecs, s.key, { required: e.target.checked })} />
                    Required
                  </label>
                  <label className="chip cursor-pointer">
                    <input type="checkbox" className="sr-only" checked={s.filterable} onChange={(e) => edit(setSpecs, s.key, { filterable: e.target.checked })} />
                    Filterable
                  </label>
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      {result?.ok === false && !result.field && <p role="alert" className="field__error">{result.message}</p>}
      <div className="flex flex-wrap gap-3 pb-4">
        <button className="btn btn--primary" aria-busy={fetcher.state !== "idle"}><Icon as={Save} size={18} />Save</button>
        <button
          type="button"
          className="btn btn--ghost"
          aria-busy={remover.state !== "idle"}
          onClick={() => confirm(`Delete ${category.name}? You can delete a category only if it is empty. If it has products, hide it.`) && remover.submit({ intent: "delete" }, { method: "post" })}
        >
          <Icon as={Trash2} size={18} />Delete
        </button>
      </div>
    </form>
  );
};
