import { useState } from "react";
import { Field } from "./Field";
import { Select } from "./Select";
import { isVariantSpec, OPTIONS_NOTE } from "../lib/forms";

/**
 * Name, brand, description, plus the inputs the subcategory defines
 * (api-guide §9): specs by type, and options as value checkboxes (free text
 * when the definition has no values). Values a variant already uses are locked:
 * once variants exist, options can only gain values.
 */
export const ProductDetailsFields = ({ product = {}, definition, usedValues = {} }) => (
  <div className="flex flex-col gap-5">
    <BasicFields product={product} />
    <SpecFields product={product} definition={definition} />
    <OptionFields product={product} definition={definition} usedValues={usedValues} />
  </div>
);

const LEGEND = "font-display text-title";

/** Name, brand and description: the same for every subcategory. */
export const BasicFields = ({ product = {} }) => (
  // Description spans both columns when a page sets these in a two-column grid.
  <>
    <Field label="Product name" name="name" required minLength={2} maxLength={150} defaultValue={product.name} />
    <Field label="Brand" name="brand" required maxLength={50} defaultValue={product.brand} />
    <Field label="Description" as="textarea" name="description" required minLength={10} maxLength={10000} defaultValue={product.description} className="sm:col-span-2 [&_textarea]:min-h-36" />
  </>
);

/** The product-scope specs, and a note naming the specs given on each variant. Renders nothing when the subcategory has no specs. */
export const SpecFields = ({ product = {}, definition, labelledBy }) => {
  const specValue = (name) => product.specs?.find((s) => s.name === name)?.value;
  const productSpecs = (definition?.specs ?? []).filter((s) => !isVariantSpec(s));
  const variantSpecs = (definition?.specs ?? []).filter(isVariantSpec);
  if (!productSpecs.length && !variantSpecs.length) return null;
  return (
    <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-4" aria-labelledby={labelledBy}>
      {/* With labelledBy the page shows the heading itself, beside the fields. */}
      {!labelledBy && <legend className={`${LEGEND} pb-3`}>Specs that buyers filter by</legend>}
      {productSpecs.map((s) => (
        <SpecInput key={s.name} spec={s} value={specValue(s.name)} />
      ))}
      {variantSpecs.length > 0 && (
        <p className="text-label text-muted sm:col-span-2">
          You give {listText(variantSpecs.map((s) => s.name))} on each variant.
        </p>
      )}
    </fieldset>
  );
};

/** The subcategory's options. Renders nothing when it has none. */
export const OptionFields = ({ product = {}, definition, usedValues = {}, labelledBy }) => {
  const chosen = (name) => product.options?.find((o) => o.name === name)?.values ?? [];
  if (!definition?.options?.length) return null;
  return (
    <fieldset className="flex flex-col gap-4" aria-labelledby={labelledBy}>
      {!labelledBy && (
        <>
          <legend className={`${LEGEND} pb-1`}>Options that buyers select</legend>
          <p className="text-label text-muted">{OPTIONS_NOTE}</p>
        </>
      )}
      {definition.options.map((o) =>
        o.photos ? (
          // The photo option (usually colour) is filled from the photos, not ticked here.
          // Its current values ride along unchanged, so saving the details keeps them.
          <div key={o.name} className="flex flex-col gap-1">
            <span className="font-bold">{o.name}</span>
            <p className="text-label text-muted">
              {chosen(o.name).length
                ? `${chosen(o.name).join(", ")}. These come from your photos: add a photo to add a ${o.name.toLowerCase()}.`
                : `This comes from your photos. Add a photo of each ${o.name.toLowerCase()} that you sell, and we name it for you.`}
            </p>
            {chosen(o.name).map((v) => <input key={v} type="hidden" name={`option.${o.name}`} value={v} />)}
          </div>
        ) : (
          <OptionInput key={o.name} option={o} chosen={chosen(o.name)} locked={usedValues[o.name] ?? []} />
        )
      )}
    </fieldset>
  );
};

// An optional spec can be set back to empty.
const NONE = { value: "", label: "None" };

const listText = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** One input for a spec, by its type. Used for product specs here and for variant specs in the variant form. */
export const SpecInput = ({ spec, value }) => {
  const label = `${spec.name}${spec.unit ? ` (${spec.unit})` : ""}${spec.required ? "" : " (optional)"}`;
  const name = `spec.${spec.name}`;
  if (spec.type === "boolean") {
    return (
      <Select
        field
        label={label}
        name={name}
        required={spec.required}
        defaultValue={value === undefined ? "" : String(value)}
        options={[...(spec.required ? [] : [NONE]), { value: "true", label: "Yes" }, { value: "false", label: "No" }]}
      />
    );
  }
  if (spec.type === "select") {
    return (
      <Select field label={label} name={name} required={spec.required} defaultValue={value ?? ""} options={[...(spec.required ? [] : [NONE]), ...spec.values]} />
    );
  }
  return <Field label={label} name={name} type={spec.type === "number" ? "number" : "text"} step="any" required={spec.required} defaultValue={value ?? ""} />;
};

const OptionInput = ({ option, chosen, locked }) => {
  const [extra, setExtra] = useState(chosen.filter((v) => !option.values.includes(v)));
  const [draft, setDraft] = useState("");
  const name = `option.${option.name}`;
  const values = [...option.values, ...extra];
  return (
    <div className="flex flex-col gap-2">
      <span className="font-bold">{option.name}</span>
      <div className="flex flex-wrap gap-2">
        {values.map((v) => (
          <label key={v} className="chip" title={locked.includes(v) ? "A variant uses this value" : undefined}>
            <input type="checkbox" name={name} value={v} defaultChecked={chosen.includes(v)} disabled={locked.includes(v)} className="sr-only" />
            {v}
            {locked.includes(v) && <input type="hidden" name={name} value={v} />}
          </label>
        ))}
        {option.values.length === 0 && (
          <span className="flex gap-2">
            <input className="input h-9 w-36" placeholder={`Add a ${option.name.toLowerCase()}`} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={`New ${option.name} value`} />
            <button type="button" className="btn btn--ghost btn--sm" disabled={!draft.trim()} onClick={() => { setExtra((x) => [...x, draft.trim()]); setDraft(""); }}>Add</button>
          </span>
        )}
      </div>
    </div>
  );
};
