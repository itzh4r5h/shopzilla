// Turn submitted form bodies into API bodies (used by route actions).

/** Picks the address fields out of a submitted body (all strings, per the API). */
export const addressFrom = (body, prefix = "", withPhone = true) => {
  const keys = ["address", "city", "state", "country", "pinCode", ...(withPhone ? ["mobileNumber"] : [])];
  return Object.fromEntries(keys.map((k) => [k, String(body[`${prefix}${k}`] ?? "").trim()]));
};

/** Builds the API product body from the submitted fields. */
export const productBodyFrom = (body, definition) => {
  const list = (v) => (v === undefined ? [] : [].concat(v)).filter(Boolean);
  const specs = (definition?.specs ?? [])
    .map((s) => {
      const raw = body[`spec.${s.name}`];
      if (raw === undefined || raw === "") return null;
      const value = s.type === "number" ? Number(raw) : s.type === "boolean" ? raw === "true" : raw;
      return { name: s.name, value };
    })
    .filter(Boolean);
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
