import { useEffect, useMemo, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Archive, Eye, FileClock, ImagePlus, PencilLine, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { getCategory } from "../../api/catalog";
import { attempt, load, readBody, unknownIntent } from "../../lib/actions";
import { formatINR, optionText, statusTag, sentence } from "../../lib/format";
import { imageProblem, invalid } from "../../lib/validate";
import { useActionToast } from "../../hooks/useActionToast";
import { Icon } from "../../ui/Icon";
import { useConfirm } from "../../hooks/useConfirm";
import { PageHeader } from "../../ui/PageHeader";
import { Field } from "../../ui/Field";
import { Dialog } from "../../ui/Dialog";
import { ProductDetailsFields, SpecInput } from "../../ui/ProductDetailsFields";
import { isVariantSpec, productBodyFrom, specsFrom } from "../../lib/forms";
import { apiFor, scopeOf } from "./scope";
import { Select } from "../../ui/Select";

export const loader = async ({ params, request }) => {
  const { product: raw, variants } = (await load(request, apiFor(request).get(params.id))).data;
  // The product endpoints send category and subcategory as plain ids, not populated objects.
  const idOf = (ref) => ref?._id ?? ref;
  const [{ category: sub }, { category: top }] = await Promise.all([
    load(request, getCategory(idOf(raw.subcategory))).then((r) => r.data),
    load(request, getCategory(idOf(raw.category))).then((r) => r.data),
  ]);
  const product = {
    ...raw,
    category: { _id: top._id, name: top.name },
    subcategory: { _id: sub._id, name: sub.name },
  };
  return { product, variants, definition: sub, scope: scopeOf(request) };
};

export const action = async ({ params, request }) => {
  const api = apiFor(request);
  const body = await readBody(request);
  const id = params.id;
  switch (body.intent) {
    case "details": {
      const { category } = (await load(request, getCategory(body.subcategory))).data;
      return attempt(request, () => api.update(id, productBodyFrom(body, category)));
    }
    case "status":
      return attempt(request, () => api.setStatus(id, body.status));
    case "delete": {
      const result = await attempt(request, () => api.remove(id));
      if (!result.ok) return result;
      return redirect(`/${scopeOf(request)}/products`);
    }
    case "upload": {
      const files = [].concat(body.images ?? []).filter((f) => f?.size);
      if (!files.length) return invalid("Select one or more photos.");
      // A product holds at most 10 photos in total (api-guide §9); the form sends how many are left.
      const room = Number(body.room);
      if (Number.isFinite(room) && files.length > room) {
        return invalid(`A product can have a maximum of 10 photos. You can add ${room} more.`);
      }
      for (const f of files) {
        const problem = imageProblem(f);
        if (problem) return invalid(`${f.name}: ${problem}`);
      }
      return attempt(request, () => api.uploadImages(id, files, body.optionValue || undefined));
    }
    case "delete-image":
      return attempt(request, () => api.deleteImage(id, body.fileId));
    case "add-variant":
    case "edit-variant": {
      const optionValues = Object.entries(body)
        .filter(([k]) => k.startsWith("opt."))
        .map(([k, value]) => ({ name: k.slice(4), value }));
      const fields = {
        price: Number(body.price),
        mrp: body.mrp ? Number(body.mrp) : undefined,
        sku: body.sku?.trim() || undefined,
        isActive: body.isActive === "true",
      };
      if (fields.mrp !== undefined && fields.mrp < fields.price) return invalid("The MRP must be equal to or more than the price.");
      // Variant-scope specs (api-guide §9). A PATCH replaces the whole list, so every one is sent.
      const { category } = (await load(request, getCategory(body.subcategory))).data;
      const variantSpecs = (category.specs ?? []).filter(isVariantSpec);
      if (variantSpecs.length) fields.specs = specsFrom(body, variantSpecs);
      if (body.intent === "add-variant") return attempt(request, () => api.addVariant(id, { ...fields, optionValues, stock: Number(body.stock) || 0 }));
      return attempt(request, () => api.updateVariant(id, body.variantId, fields));
    }
    case "stock":
      return attempt(request, () => api.setStock(id, body.variantId, Number(body.stock)));
    case "delete-variant":
      return attempt(request, () => api.deleteVariant(id, body.variantId));
    default:
      return unknownIntent(body.intent);
  }
};

export const Component = () => {
  const { guard } = useConfirm();
  const { product, variants, definition, scope } = useLoaderData();
  const [params] = useSearchParams();
  const status = useFetcher();
  useActionToast(status);
  const usedValues = useMemo(() => {
    const out = {};
    for (const v of variants) for (const o of v.optionValues) (out[o.name] ??= []).push(o.value);
    return out;
  }, [variants]);

  const setStatus = (s) => status.submit({ intent: "status", status: s }, { method: "post" });

  return (
    <div className="wrap pt-6 flex flex-col gap-8">
      <PageHeader title={product.name} back={`/${scope}/products`} backLabel="All products">
        <span className={`tag ${statusTag(product.status)}`}>{sentence(product.status === "active" ? "live" : product.status)}</span>
        {product.status === "active" && (
          <Link to={`/products/${product.slug}`} className="btn btn--ghost btn--sm"><Icon as={Eye} size={16} />Show in shop</Link>
        )}
        {product.status !== "active" && (
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setStatus("active")} aria-busy={status.state !== "idle"}>
            <Icon as={Upload} size={16} />Publish
          </button>
        )}
        {product.status === "active" && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStatus("draft")}><Icon as={FileClock} size={16} />Unpublish</button>
        )}
        {product.status !== "archived" && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStatus("archived")}><Icon as={Archive} size={16} />Archive</button>
        )}
        <status.Form method="post">
          <button name="intent" value="delete" className="icon-btn size-9" aria-label="Delete product" onClick={guard({ title: "Delete this product?", body: "This also deletes its variants, reviews and photos." })}><Icon as={Trash2} size={16} /></button>
        </status.Form>
      </PageHeader>

      {params.get("created") && (
        <p role="status" className="card card--highlight font-bold">We saved the draft. Add variants and one or more photos. Then publish the product.</p>
      )}

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-8 items-start">
        <Details product={product} definition={definition} usedValues={usedValues} />
        <Images product={product} />
      </div>
      <Variants product={product} variants={variants} specs={(definition.specs ?? []).filter(isVariantSpec)} />
    </div>
  );
};

const Details = ({ product, definition, usedValues }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <section className="card p-6 flex flex-col gap-4">
      <h2 className="h-heading">Details.</h2>
      <p className="text-label text-muted">{product.category.name} / {product.subcategory.name}</p>
      <fetcher.Form method="post" className="flex flex-col gap-5">
        <input type="hidden" name="subcategory" value={product.subcategory._id} />
        <ProductDetailsFields product={product} definition={definition} usedValues={usedValues} />
        <button name="intent" value="details" className="btn btn--primary w-fit" aria-busy={fetcher.state !== "idle"}>
          <Icon as={Save} size={18} />Save details
        </button>
      </fetcher.Form>
    </section>
  );
};

const Images = ({ product }) => {
  const { guard } = useConfirm();
  const upload = useFetcher();
  const remove = useFetcher();
  useActionToast(upload);
  useActionToast(remove);
  // Photos are grouped by the subcategory's photo option (api-guide §9), e.g. one set per colour.
  const photoOption = product.options.find((o) => o.name === product.photoOption) ?? null;
  const count = product.media.reduce((s, g) => s + g.images.length, 0);
  const groups = [{ optionValue: null, label: "General" }, ...(photoOption?.values ?? []).map((v) => ({ optionValue: v, label: v }))];
  const [formKey, setFormKey] = useState(0);
  useEffect(() => {
    if (upload.state === "idle" && upload.data?.ok) setFormKey((k) => k + 1);
  }, [upload.state, upload.data]);

  return (
    <section className="card card--highlight p-6 flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <h2 className="h-heading">Photos.</h2>
        <span className="text-label font-bold">{count} of 10</span>
      </div>
      {groups.map((g) => {
        const imgs = product.media.find((m) => m.optionValue === g.optionValue)?.images ?? [];
        if (!imgs.length && g.optionValue !== null) return null;
        return (
          <div key={g.label} className="flex flex-col gap-2">
            <h3 className="font-bold text-label">{g.label}</h3>
            {imgs.length ? (
              <ul className="grid grid-cols-4 gap-2">
                {imgs.map((im) => (
                  <li key={im.fileId} className="relative aspect-square rounded-inner overflow-hidden bg-surface">
                    <img src={im.url} alt="" className="w-full h-full object-cover" />
                    <remove.Form method="post" className="absolute top-1 right-1">
                      <input type="hidden" name="fileId" value={im.fileId} />
                      <button name="intent" value="delete-image" className="icon-btn size-7 bg-surface" aria-label={`Delete ${g.label} photo`} onClick={guard({ title: "Delete this photo?" })}>
                        <Icon as={X} size={16} />
                      </button>
                    </remove.Form>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-label">There are no general photos.</p>
            )}
          </div>
        );
      })}
      <upload.Form key={formKey} method="post" encType="multipart/form-data" className="flex flex-col gap-3 pt-2 border-t-2 border-dashed border-ink/25">
        {photoOption && (
          <Select
            field
            label={`${photoOption.name} for these photos`}
            name="optionValue"
            defaultValue=""
            options={[{ value: "", label: `General (all values of ${photoOption.name.toLowerCase()})` }, ...photoOption.values]}
          />
        )}
        {!photoOption && product.options.length > 0 && (
          <p className="text-label text-muted">Photos in this subcategory are not grouped by an option, so every photo shows for every choice.</p>
        )}
        <input type="hidden" name="room" value={Math.max(0, 10 - count)} />
        <Field label="Photos" name="images" type="file" multiple accept="image/png,image/jpeg,image/webp" required disabled={count >= 10} hint="PNG, JPEG or WebP. The maximum size is 1 MB for each photo." className="[&_input]:pt-2" />
        <button name="intent" value="upload" className="btn btn--dark w-fit" disabled={count >= 10} aria-busy={upload.state !== "idle"}>
          <Icon as={ImagePlus} size={18} />Add photos
        </button>
      </upload.Form>
    </section>
  );
};

const Variants = ({ product, variants, specs }) => {
  const [editing, setEditing] = useState(null); // null · "new" · variant
  const save = useFetcher();
  useActionToast(save);
  useEffect(() => {
    if (save.state === "idle" && save.data?.ok) setEditing(null);
  }, [save.state, save.data]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="h-heading">Variants.</h2>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => setEditing("new")}>
          <Icon as={Plus} size={16} />Add variant
        </button>
      </div>
      {variants.length ? (
        <div className="card card--flat p-0 overflow-x-auto">
          <table className="table min-w-[44rem]">
            <thead><tr><th>Variant</th><th>SKU</th><th className="text-right">Price</th><th className="text-right">MRP</th><th>Stock</th><th>Sold</th><th /></tr></thead>
            <tbody>
              {variants.map((v) => <VariantRow key={v._id} v={v} specs={specs} onEdit={() => setEditing(v)} />)}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="card card--flat">There are no variants. Add a variant for each combination that you sell.</p>
      )}

      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === "new" ? "New variant" : "Edit variant"}>
        {editing && (
          <save.Form method="post" className="flex flex-col gap-4">
            <input type="hidden" name="subcategory" value={product.subcategory._id} />
            {editing === "new" ? (
              product.options.map((o) => (
                <Select key={o.name} field label={o.name} name={`opt.${o.name}`} required options={o.values} />
              ))
            ) : (
              <>
                <input type="hidden" name="variantId" value={editing._id} />
                <p className="font-bold">{optionText(editing.optionValues) || "Single variant"}</p>
              </>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Price (₹)" name="price" type="number" min="1" step="0.01" required defaultValue={editing.price} />
              <Field label="MRP (₹, optional)" name="mrp" type="number" min="1" step="0.01" defaultValue={editing.mrp ?? ""} />
              {editing === "new" && <Field label="Stock" name="stock" type="number" min="0" step="1" defaultValue={0} />}
              <Field label="SKU (optional)" name="sku" maxLength={40} defaultValue={editing.sku ?? ""} hint={editing === "new" ? "Made for you if left empty" : undefined} />
              {specs.map((s) => (
                <SpecInput key={s.name} spec={s} value={editing.specs?.find((v) => v.name === s.name)?.value} />
              ))}
            </div>
            <Select
              field
              label="Sold"
              name="isActive"
              defaultValue={String(editing.isActive ?? true)}
              options={[
                { value: "true", label: "Yes, buyers can select it" },
                { value: "false", label: "No, hide it" },
              ]}
            />
            <button name="intent" value={editing === "new" ? "add-variant" : "edit-variant"} className="btn btn--primary w-fit" aria-busy={save.state !== "idle"}>
              <Icon as={Save} size={18} />Save variant
            </button>
          </save.Form>
        )}
      </Dialog>
    </section>
  );
};

/** "Weight 180 g, Waterproof yes": a variant's spec values, with units, in the definition's order. */
const specText = (variant, specs) =>
  specs
    .map((d) => {
      const value = variant.specs?.find((s) => s.name === d.name)?.value;
      if (value === undefined || value === null || value === "") return null;
      if (typeof value === "boolean") return `${d.name} ${value ? "yes" : "no"}`;
      return `${d.name} ${value}${d.unit ? ` ${d.unit}` : ""}`;
    })
    .filter(Boolean)
    .join(", ");

const VariantRow = ({ v, specs, onEdit }) => {
  const details = specText(v, specs);
  const { guard } = useConfirm();
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <tr className={fetcher.state !== "idle" ? "opacity-60" : ""}>
      <td>
        <span className="font-bold">{optionText(v.optionValues) || "Single"}</span>
        {details && <span className="block text-label text-muted">{details}</span>}
      </td>
      <td className="text-label">{v.sku}</td>
      <td className="text-right figure">{formatINR(v.price)}</td>
      <td className="text-right text-muted">{v.mrp ? formatINR(v.mrp) : "–"}</td>
      <td>
        <fetcher.Form method="post" className="flex gap-2 items-center">
          <input type="hidden" name="variantId" value={v._id} />
          <input name="stock" type="number" min="0" step="1" defaultValue={v.stock} key={v.stock} aria-label={`Stock for ${optionText(v.optionValues)}`} className={`input h-9 w-20 ${v.stock === 0 ? "border-danger" : ""}`} />
          <button name="intent" value="stock" className="btn btn--ghost btn--sm">Set stock</button>
        </fetcher.Form>
      </td>
      <td>{v.isActive ? <span className="tag tag--success">Yes</span> : <span className="tag tag--neutral">Hidden</span>}</td>
      <td>
        <fetcher.Form method="post" className="flex gap-2 justify-end">
          <input type="hidden" name="variantId" value={v._id} />
          <button type="button" className="icon-btn size-9" aria-label="Edit variant" onClick={onEdit}><Icon as={PencilLine} size={16} /></button>
          <button name="intent" value="delete-variant" className="icon-btn size-9" aria-label="Delete variant" onClick={guard({ title: "Delete this variant?" })}>
            <Icon as={Trash2} size={16} />
          </button>
        </fetcher.Form>
      </td>
    </tr>
  );
};
