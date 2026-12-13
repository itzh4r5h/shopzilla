// Turn submitted form bodies into API bodies (used by route actions).

/** Picks the address fields out of a submitted body (all strings, per the API). */
export const addressFrom = (body, prefix = "", withPhone = true) => {
  const keys = ["address", "city", "state", "country", "pinCode", ...(withPhone ? ["mobileNumber"] : [])];
  return Object.fromEntries(keys.map((k) => [k, String(body[`${prefix}${k}`] ?? "").trim()]));
};

/** Where a spec is filled in (api-guide §6): on the product, or on each variant. */
export const isVariantSpec = (spec) => spec.scope === "variant";

/** Reads the submitted `spec.<name>` fields for the given spec definitions; empty ones are left out. */
export const specsFrom = (body, definitions = []) =>
  definitions
    .map((s) => {
      const raw = body[`spec.${s.name}`];
      if (raw === undefined || raw === "") return null;
      const value = s.type === "number" ? Number(raw) : s.type === "boolean" ? raw === "true" : raw;
      return { name: s.name, value };
    })
    .filter(Boolean);

/** Builds the API product body from the submitted fields. Variant-scope specs go on each variant instead. */
export const productBodyFrom = (body, definition) => {
  const list = (v) => (v === undefined ? [] : [].concat(v)).filter(Boolean);
  const specs = specsFrom(body, (definition?.specs ?? []).filter((s) => !isVariantSpec(s)));
  const options = (definition?.options ?? [])
    .map((o) => ({ name: o.name, values: [...new Set(list(body[`option.${o.name}`]))] }))
    .filter((o) => o.values.length);
  return {
    name: String(body.name ?? "").trim(),
    brand: String(body.brand ?? "").trim(),
    description: String(body.description ?? "").trim(),
    specs,
    options,
  };
};

/** Explains options, beside the option inputs on the new-product page and the product editor. */
export const OPTIONS_NOTE = "Each combination of options is a variant. Each variant has its own price and stock. You can add a maximum of 3 options.";
