import { useEffect, useMemo, useState } from "react";
import { Link, redirect, useFetcher, useLoaderData, useSearchParams } from "react-router";
import { Archive, Check, ChevronLeft, ChevronRight, Crop, Eye, FileClock, ImagePlus, LoaderCircle, PencilLine, Plus, Save, Trash2, Upload, X } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import { A11y, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/a11y";
import "swiper/css/pagination";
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
import { BasicFields, OptionFields, SpecFields, SpecInput } from "../../ui/ProductDetailsFields";
import { FormSection } from "../../ui/FormSection";
import { isVariantSpec, OPTIONS_NOTE, productBodyFrom, specsFrom } from "../../lib/forms";
import { apiFor, scopeOf } from "./scope";
import { Select } from "../../ui/Select";
import { COLOUR_NAMES, detectColour } from "../../lib/colour";
import { PhotoCropDialog } from "../../ui/PhotoCropDialog";
import { Deferred } from "../../ui/Deferred";
import { SkeletonLines, SkeletonBlock } from "../../ui/Skeleton";

const read = async ({ params, request }) => {
  const { product: raw, variants } = (await load(request, apiFor(request).get(params.id))).data;
  // The product endpoints send category and subcategory as plain ids, not populated objects.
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

/** Returned unawaited, so the page opens at once with a skeleton (ui/Deferred). */
export const loader = (args) => ({ page: read(args) });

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
    case "rename-colour": {
      const result = await attempt(request, () => api.renameOption(id, { option: body.option, from: body.from, to: body.to }));
      return result.ok ? { ...result, message: `Renamed ${body.from} to ${body.to}.` } : result;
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
      return uploadByColour(request, api, id, files, [].concat(body.colour ?? []));
    }
    case "delete-image": {
      const result = await attempt(request, () => api.deleteImage(id, body.fileId));
      if (result.ok) await dropUnusedColours(request, api, id);
      return result;
    }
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

const idOf = (ref) => ref?._id ?? ref;
const sameText = (a, b) => a.toLowerCase() === b.toLowerCase();
const plainOptions = (options) => options.map((o) => ({ name: o.name, values: o.values }));

/**
 * Colours come from the photos, not from a list the seller ticks: each photo arrives with
 * the colour named from it (src/lib/colour.js), which the seller could correct. New colours
 * are added to the product's photo option first, as uploads must use its values (api-guide §9);
 * then each colour's photos go into its group. An empty colour means a general photo.
 */
const uploadByColour = async (request, api, id, files, colours) => {
  const { product } = (await load(request, api.get(id))).data;
  const { category } = (await load(request, getCategory(idOf(product.subcategory)))).data;
  const photoName = category.options?.find((o) => o.photos)?.name;
  const current = product.options.find((o) => photoName && o.name === photoName);
  const values = [...(current?.values ?? [])];

  // Each photo's group, spelt as the product already spells it.
  const groups = new Map();
  files.forEach((file, i) => {
    const raw = photoName ? String(colours[i] ?? "").trim() : "";
    let value = raw ? values.find((v) => sameText(v, raw)) : "";
    if (raw && !value) values.push((value = raw));
    groups.set(value, [...(groups.get(value) ?? []), file]);
  });

  if (photoName && values.length > (current?.values.length ?? 0)) {
    const options = current
      ? product.options.map((o) => (o === current ? { ...o, values } : o))
      : [...product.options, { name: photoName, values }];
    const saved = await attempt(request, () => api.update(id, { options: plainOptions(options) }));
    if (!saved.ok) return saved;
  }

  let added = 0;
  for (const [value, group] of groups) {
    const result = await attempt(request, () => api.uploadImages(id, group, value || undefined));
    if (!result.ok) return added ? { ...result, message: `We added ${added} photos. Then this failed: ${result.message}` } : result;
    added += group.length;
  }
  const named = [...groups.keys()].filter(Boolean);
  return {
    ok: true,
    message: `We added ${added === 1 ? "1 photo" : `${added} photos`}${named.length ? ` in ${named.join(", ")}` : ""}.`,
  };
};

/** After a photo is deleted: a colour with no photos left and no variant using it leaves the product. */
const dropUnusedColours = async (request, api, id) => {
  const { product, variants } = (await load(request, api.get(id))).data;
  const photo = product.options.find((o) => o.name === product.photoOption);
  if (!photo) return;
  const used = (value) =>
    product.media.some((m) => m.optionValue === value && m.images.length) ||
    variants.some((v) => v.optionValues.some((ov) => ov.name === photo.name && ov.value === value));
  const values = photo.values.filter(used);
  if (values.length === photo.values.length) return;
  const options = values.length ? product.options.map((o) => (o === photo ? { ...o, values } : o)) : product.options.filter((o) => o !== photo);
  await attempt(request, () => api.update(id, { options: plainOptions(options) }));
};

export const Component = () => {
  const { page } = useLoaderData();
  return (
    <Deferred resolve={page} fallback={<div className="wrap pt-6 flex flex-col gap-8"><SkeletonLines lines={2} /><SkeletonBlock className="h-96" /></div>}>
      {(data) => <Page data={data} />}
    </Deferred>
  );
};

const Page = ({ data }) => {
  const { guard } = useConfirm();
  const { product, variants, definition, scope } = data;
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

      {/* While it is a draft, the page leads with what is left to do, in the order it is done. */}
      {product.status === "draft" && (
        <Steps
          created={Boolean(params.get("created"))}
          photos={product.media.reduce((s, g) => s + g.images.length, 0)}
          variants={variants.length}
          onPublish={() => setStatus("active")}
          busy={status.state !== "idle"}
        />
      )}

      <Images product={product} definition={definition} />
      <Variants product={product} variants={variants} specs={(definition.specs ?? []).filter(isVariantSpec)} photoName={definition.options?.find((o) => o.photos)?.name ?? null} />
      <Details product={product} definition={definition} usedValues={usedValues} />
    </div>
  );
};

const Steps = ({ created, photos, variants, onPublish, busy }) => {
  const steps = [
    { title: "Add photos", done: photos > 0, text: photos ? `${photos} ${photos === 1 ? "photo" : "photos"}` : "One or more photos." },
    { title: "Add variants", done: variants > 0, text: variants ? `${variants} ${variants === 1 ? "variant" : "variants"}` : "Each one has a price and stock." },
  ];
  const ready = steps.every((s) => s.done);
  return (
    <section aria-labelledby="steps-title" className="card card--highlight p-6 md:p-8 flex flex-col gap-5">
      <h2 id="steps-title" className="h-heading" role={created ? "status" : undefined}>{created ? "We saved the draft." : "Finish the draft."}</h2>
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex items-start gap-3">
            <StepMark n={i + 1} done={s.done} />
            <div>
              <p className="font-bold">{s.title}</p>
              <p className="text-label">{s.done ? `Done: ${s.text}` : s.text}</p>
            </div>
          </li>
        ))}
        <li className="flex items-start gap-3">
          <StepMark n={3} done={false} />
          <div className="flex flex-col gap-2 items-start">
            <p className="font-bold">Publish</p>
            {ready ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={onPublish} aria-busy={busy}><Icon as={Upload} size={16} />Publish</button>
            ) : (
              <p className="text-label">Buyers see the product after you publish it.</p>
            )}
          </div>
        </li>
      </ol>
    </section>
  );
};

const StepMark = ({ n, done }) => (
  <span className={`grid place-items-center size-8 shrink-0 rounded-full border-2 font-bold ${done ? "bg-ink text-paper border-ink" : "border-current"}`}>
    {done ? <Icon as={Check} size={16} /> : <span aria-hidden="true">{n}</span>}
    <span className="sr-only">{done ? `Step ${n}, done.` : `Step ${n}.`}</span>
  </span>
);

const Details = ({ product, definition, usedValues }) => {
  const fetcher = useFetcher();
  useActionToast(fetcher);
  return (
    <fetcher.Form method="post" className="card p-6 md:p-10">
      <input type="hidden" name="subcategory" value={product.subcategory._id} />
      <FormSection id="details" title="Details." note={`${product.category.name} / ${product.subcategory.name}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <BasicFields product={product} />
        </div>
      </FormSection>
      {definition.specs?.length > 0 && (
        <FormSection id="specs" title="Specs." note="Buyers filter by these.">
          <SpecFields product={product} definition={definition} labelledBy="specs-title" />
        </FormSection>
      )}
      {definition.options?.length > 0 && (
        <FormSection id="options" title="Options." note={OPTIONS_NOTE}>
          <OptionFields product={product} definition={definition} usedValues={usedValues} labelledBy="options-title" />
        </FormSection>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-10 pt-6">
        <button name="intent" value="details" className="btn btn--primary w-fit lg:col-start-2" aria-busy={fetcher.state !== "idle"}>
          <Icon as={Save} size={18} />Save details
        </button>
      </div>
    </fetcher.Form>
  );
};

const Images = ({ product, definition }) => {
  const { guard } = useConfirm();
  const upload = useFetcher();
  const remove = useFetcher();
  useActionToast(upload);
  useActionToast(remove);
  // Photos are grouped by the subcategory's photo option (api-guide §9), e.g. one set per colour.
  // Its values come from the photos themselves: each new photo's colour is read and named here.
  const photoName = definition.options?.find((o) => o.photos)?.name ?? null;
  const photoOption = product.options.find((o) => o.name === photoName) ?? null;
  const count = product.media.reduce((s, g) => s + g.images.length, 0);
  const groups = [{ optionValue: null, label: "General" }, ...(photoOption?.values ?? []).map((v) => ({ optionValue: v, label: v }))];
  // Every photo in one reel, general ones first. Where photos go by colour, each is marked with
  // its group, and "General" means every colour.
  const photos = groups.flatMap((g) =>
    (product.media.find((m) => m.optionValue === g.optionValue)?.images ?? []).map((im) => ({ ...im, group: photoName ? g.label : null }))
  );
  const deleting = remove.state !== "idle" ? remove.formData?.get("fileId") : null;
  const [reel, setReel] = useState(null);
  // Whether the reel is at its first or last photo; both when every photo fits and nothing scrolls.
  const [edges, setEdges] = useState({ start: true, end: true });
  const readEdges = (s) => setEdges((e) => (e.start === s.isBeginning && e.end === s.isEnd ? e : { start: s.isBeginning, end: s.isEnd }));

  const [pending, setPending] = useState([]); // [{ key, original, file, url, name, hex, named }]
  const [reading, setReading] = useState(false);
  // Photos still to fit in the square frame, one at a time; `total` counts this round for "2 of 3".
  const [queue, setQueue] = useState({ keys: [], total: 0 });
  const fitting = pending.find((p) => p.key === queue.keys[0]) ?? null;
  const uploading = upload.state !== "idle";
  const room = Math.max(0, 10 - count - pending.length);
  const names = [...new Set([...(photoOption?.values ?? []), ...COLOUR_NAMES.map((c) => c.name)])];

  const choose = async (e) => {
    const files = [...e.target.files].slice(0, room);
    e.target.value = "";
    if (!files.length) return;
    setReading(true);
    const read = await Promise.all(
      files.map(async (file) => {
        const colour = photoName ? await detectColour(file).catch(() => null) : null;
        return { key: crypto.randomUUID(), original: file, file, url: URL.createObjectURL(file), name: colour?.name ?? "", hex: colour?.hex ?? null, named: false };
      })
    );
    setPending((list) => [...list, ...read]);
    setReading(false);
    setQueue({ keys: read.map((r) => r.key), total: read.length });
  };
  const next = () => setQueue((q) => ({ ...q, keys: q.keys.slice(1) }));
  const fitted = async (file) => {
    const key = fitting.key;
    next();
    // The colour is read again from the part that was kept, unless the seller named it.
    const colour = photoName && !fitting.named ? await detectColour(file).catch(() => null) : null;
    setPending((list) =>
      list.map((p) => {
        if (p.key !== key) return p;
        URL.revokeObjectURL(p.url);
        return { ...p, file, url: URL.createObjectURL(file), ...(colour ? { name: colour.name, hex: colour.hex } : {}) };
      })
    );
  };
  const drop = (key) =>
    setPending((list) => {
      const gone = list.find((p) => p.key === key);
      if (gone) URL.revokeObjectURL(gone.url);
      return list.filter((p) => p.key !== key);
    });
  const send = () => {
    const form = new FormData();
    form.append("intent", "upload");
    form.append("room", String(Math.max(0, 10 - count)));
    for (const p of pending) {
      form.append("images", p.file);
      form.append("colour", p.name);
    }
    upload.submit(form, { method: "post", encType: "multipart/form-data" });
  };
  useEffect(() => {
    if (upload.state !== "idle" || !upload.data?.ok) return;
    setQueue({ keys: [], total: 0 });
    setPending((list) => {
      for (const p of list) URL.revokeObjectURL(p.url);
      return [];
    });
  }, [upload.state, upload.data]);

  return (
    <section aria-labelledby="photos-title" className="card p-6 md:p-10 grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-x-10 gap-y-6">
      {/* Left: the photos the product has, in a reel. Right: adding more. */}
      <div className="flex flex-col gap-5 min-w-0">
        <div className="flex items-end justify-between gap-3">
          <h2 id="photos-title" className="h-heading whitespace-nowrap">Photos.</h2>
          <div className="flex items-center gap-3">
            <span className="text-label font-bold whitespace-nowrap">{count} of 10</span>
            {/* Phones swipe the reel, as on the product page; the arrows are for wider screens. */}
            {!(edges.start && edges.end) && (
              <span className="hidden sm:flex gap-2">
                <button type="button" className="icon-btn size-9" aria-label="Previous photo" aria-controls="photo-reel" disabled={edges.start} onClick={() => reel?.slidePrev()}>
                  <Icon as={ChevronLeft} size={18} />
                </button>
                <button type="button" className="icon-btn size-9" aria-label="Next photo" aria-controls="photo-reel" disabled={edges.end} onClick={() => reel?.slideNext()}>
                  <Icon as={ChevronRight} size={18} />
                </button>
              </span>
            )}
          </div>
        </div>
        {photos.length ? (
          // Sized by the column, not the window: one photo and a peek of the next in a narrow
          // column, two from 440px, three from 760px.
          <Swiper
            id="photo-reel"
            className="photo-reel"
            modules={[Pagination, A11y]}
            pagination={{ clickable: true }}
            grabCursor
            breakpointsBase="container"
            slidesPerView={1.15}
            spaceBetween={12}
            breakpoints={{ 440: { slidesPerView: 2, spaceBetween: 16 }, 760: { slidesPerView: 3, spaceBetween: 16 } }}
            onSwiper={(s) => {
              setReel(s);
              readEdges(s);
            }}
            onProgress={readEdges}
          >
            {photos.map((im, i) => (
              <SwiperSlide key={im.fileId} className={deleting === im.fileId ? "opacity-50" : undefined} aria-busy={deleting === im.fileId || undefined}>
                <div className="card__photo relative aspect-square">
                  <img src={im.url} alt={im.group ? `${im.group} photo` : `Photo ${i + 1}`} />
                  {im.group && (
                    <span className="absolute top-2 left-2 max-w-[calc(100%-4.5rem)] truncate rounded-pill bg-inverse text-on-inverse text-caption font-bold px-2.5 py-1">
                      {im.group}
                    </span>
                  )}
                  <remove.Form method="post" className="absolute top-2 right-2">
                    <input type="hidden" name="fileId" value={im.fileId} />
                    <button name="intent" value="delete-image" className="icon-btn bg-surface" aria-label={`Delete ${im.group ? `${im.group} ` : ""}photo ${i + 1}`} onClick={guard({ title: "Delete this photo?" })}>
                      <Icon as={X} size={20} />
                    </button>
                  </remove.Form>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
        ) : (
          <p className="grid place-items-center min-h-40 flex-1 rounded-inner border-2 border-dashed border-line text-label text-muted text-center p-6">There are no photos yet.</p>
        )}
        {photoOption?.values.length > 0 && <Colours product={product} option={photoOption} names={names} />}
      </div>

      <div className="flex flex-col gap-3 pt-6 lg:pt-0 lg:pl-10 border-t-2 lg:border-t-0 lg:border-l-2 border-dashed border-line">
        {photoName && (
          <p className="text-label">
            Add a photo of each {photoName.toLowerCase()} that you sell. We name the {photoName.toLowerCase()} from the photo. You can change the name before you add it, or later under {photoName}s.
          </p>
        )}
        <Field
          label="Photos"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          disabled={room === 0 || reading}
          onChange={choose}
          hint={room === 0 ? "A product can have a maximum of 10 photos." : "PNG, JPEG or WebP. You fit each photo in the frame next. A photo that you do not fit can be at most 1 MB."}
          className="[&_input]:pt-2"
        />
        {reading && <p className="text-label" role="status">Reading the colours…</p>}
        {pending.length > 0 && (
          <ul className={`flex flex-col gap-2 ${uploading ? "opacity-60" : ""}`} aria-label="Photos to add" aria-busy={uploading}>
            {pending.map((p) => (
              <li key={p.key} className="card card--flat p-2 grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-3 items-center">
                <img src={p.url} alt="" className="size-14 rounded-inner object-cover bg-surface" />
                {photoName ? (
                  <div className="flex items-end gap-2 min-w-0">
                    <span className="swatch-dot mb-3" style={{ backgroundColor: p.hex ?? "transparent" }} aria-hidden="true" />
                    <Select
                      field
                      label={photoName}
                      value={p.name}
                      options={[{ value: "", label: "General (every colour)" }, ...names]}
                      onChange={(name) => setPending((list) => list.map((x) => (x.key === p.key ? { ...x, name, named: true } : x)))}
                      className="flex-1 min-w-0"
                    />
                  </div>
                ) : (
                  <span className="text-label truncate">{p.file.name}</span>
                )}
                <span className="flex gap-1">
                  <button type="button" className="icon-btn size-9" aria-label={`Fit ${p.original.name} in the frame again`} disabled={uploading} onClick={() => setQueue({ keys: [p.key], total: 1 })}><Icon as={Crop} size={16} /></button>
                  <button type="button" className="icon-btn size-9" aria-label={`Remove ${p.file.name}`} disabled={uploading} onClick={() => drop(p.key)}><Icon as={X} size={16} /></button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn btn--dark w-fit" disabled={!pending.length || reading} aria-busy={uploading} onClick={uploading ? undefined : send}>
          <Icon as={uploading ? LoaderCircle : ImagePlus} size={18} className={uploading ? "motion-safe:animate-spin" : ""} />
          {uploading
            ? `Uploading ${pending.length > 1 ? `${pending.length} photos` : "the photo"}…`
            : pending.length > 1 ? `Add ${pending.length} photos` : "Add photo"}
        </button>
        {uploading && <p role="status" className="text-label">Uploading. Keep this page open until the photos show on the left.</p>}
        <PhotoCropDialog
          file={fitting?.original ?? null}
          shape="square"
          out={1200}
          title={queue.total > 1 ? `Fit photo ${queue.total - queue.keys.length + 1} of ${queue.total}` : "Fit the photo"}
          hint="Drag the photo to choose what shows in the square. Zoom in to show less of it."
          saveLabel="Done"
          skip={{ label: "Keep as it is", onClick: next }}
          onCancel={() => setQueue({ keys: [], total: 0 })}
          onSave={fitted}
        />
      </div>
    </section>
  );
};

/**
 * The product's colours (its photo option's values), each with a picker to rename it. The name was
 * read from a photo and can be wrong; a rename changes the photos' group and every variant at once.
 */
const Colours = ({ product, option, names }) => {
  const rename = useFetcher();
  useActionToast(rename);
  const busy = rename.state !== "idle" ? rename.formData?.get("from") : null;
  const firstPhoto = (value) => product.media.find((m) => m.optionValue === value)?.images[0]?.url ?? null;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-bold">{option.name}s</h3>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {option.values.map((value) => (
          <li key={value} className={`card card--flat p-2 grid grid-cols-[3rem_minmax(0,1fr)] gap-3 items-end ${busy === value ? "opacity-60" : ""}`} aria-busy={busy === value || undefined}>
            {firstPhoto(value) ? (
              <img src={firstPhoto(value)} alt="" className="size-12 rounded-inner object-cover bg-surface" />
            ) : (
              <span className="size-12 rounded-inner bg-surface" aria-hidden="true" />
            )}
            <Select
              field
              label={`Rename ${value}`}
              value={value}
              options={names}
              disabled={Boolean(busy)}
              onChange={(to) => to !== value && rename.submit({ intent: "rename-colour", option: option.name, from: value, to }, { method: "post" })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};

const Variants = ({ product, variants, specs, photoName }) => {
  // Colours come from photos, and a product can gain the colour option only before it has variants.
  const needsPhotosFirst = photoName && !variants.length && !product.options.some((o) => o.name === photoName);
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
        <div className="card card--flat p-0 overflow-clip lg:overflow-x-auto">
          {/* Below lg each variant is a block of its own (.table--variants), one across on phones and
              two on tablets; the roles keep it a table for screen readers. */}
          <table role="table" className="table table--variants max-lg:block lg:min-w-[44rem]">
            <thead role="rowgroup"><tr role="row"><th role="columnheader">Variant</th><th role="columnheader">SKU</th><th role="columnheader" className="text-right">Price</th><th role="columnheader" className="text-right">MRP</th><th role="columnheader">Stock</th><th role="columnheader">Sold</th><th role="columnheader"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody role="rowgroup">
              {variants.map((v) => <VariantRow key={v._id} v={v} specs={specs} onEdit={() => setEditing(v)} />)}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="card card--flat">
          {needsPhotosFirst
            ? `Add the photos first. Each ${photoName.toLowerCase()} comes from its photos, and each variant needs its ${photoName.toLowerCase()}.`
            : "There are no variants. Add a variant for each combination that you sell."}
        </p>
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
    <tr role="row" className={fetcher.state !== "idle" ? "opacity-60" : ""}>
      <td role="cell" className="variant__name">
        <span className="font-bold">{optionText(v.optionValues) || "Single"}</span>
        {details && <span className="block text-label text-muted">{details}</span>}
      </td>
      <td role="cell" data-label="SKU" className="variant__sku text-label">{v.sku}</td>
      <td role="cell" data-label="Price" className="variant__price lg:text-right figure">{formatINR(v.price)}</td>
      <td role="cell" data-label="MRP" className="variant__mrp lg:text-right text-muted">{v.mrp ? formatINR(v.mrp) : "–"}</td>
      <td role="cell" data-label="Stock" className="variant__stock">
        <fetcher.Form method="post" className="flex max-lg:flex-wrap gap-2 items-center">
          <input type="hidden" name="variantId" value={v._id} />
          <input name="stock" type="number" min="0" step="1" defaultValue={v.stock} key={v.stock} aria-label={`Stock for ${optionText(v.optionValues)}`} className={`input h-9 w-20 ${v.stock === 0 ? "border-danger" : ""}`} />
          <button name="intent" value="stock" className="btn btn--ghost btn--sm">Set stock</button>
        </fetcher.Form>
      </td>
      <td role="cell" data-label="Sold" className="variant__sold">{v.isActive ? <span className="tag tag--success">Yes</span> : <span className="tag tag--neutral">Hidden</span>}</td>
      <td role="cell" className="variant__actions">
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
