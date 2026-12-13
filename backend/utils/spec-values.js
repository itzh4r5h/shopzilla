// checks the specs a seller filled in against the subcategory's spec definitions.
// used by products (scope "product") and variants (scope "variant"), so both follow the same rules

const SPEC_SCOPES = ["product", "variant"];

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// checks one spec value against its definition, returns an error message or null
const specValueError = (definition, value) => {
  switch (definition.type) {
    case "number":
      return typeof value === "number" && Number.isFinite(value) ? null : "must be a number";
    case "boolean":
      return typeof value === "boolean" ? null : "must be true or false";
    case "select":
      return definition.values.includes(value) ? null : `must be one of ${definition.values.join(", ")}`;
    default:
      return typeof value === "string" && value.trim() && value.length <= 200
        ? null
        : "must be text of at most 200 characters";
  }
};

// returns error messages (empty = fine). spec names are rewritten to the category's spelling
const checkSpecs = (specs, subcategory, scope) => {
  const errors = [];
  const used = new Set();
  const definitions = subcategory.specs.filter((item) => (item.scope ?? "product") === scope);

  for (const spec of specs) {
    const definition = subcategory.specs.find((item) => sameName(item.name, spec.name));
    if (!definition) {
      errors.push(`"${spec.name}" is not a spec of ${subcategory.name}`);
      continue;
    }
    if ((definition.scope ?? "product") !== scope) {
      errors.push(
        scope === "product"
          ? `"${definition.name}" is set on each variant, not on the product`
          : `"${definition.name}" is set on the product, not on a variant`
      );
      continue;
    }
    spec.name = definition.name;

    if (used.has(definition.name)) errors.push(`spec "${definition.name}" is listed twice`);
    used.add(definition.name);

    const error = specValueError(definition, spec.value);
    if (error) errors.push(`${definition.name} ${error}`);
  }

  const missing = definitions.filter((item) => item.required && !used.has(item.name));
  if (missing.length) {
    errors.push(`${missing.map((item) => item.name).join(", ")} required`);
  }
  return errors;
};

module.exports = { SPEC_SCOPES, sameName, checkSpecs };
