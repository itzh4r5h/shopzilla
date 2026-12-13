const Joi = require("joi");
const { validateSchema } = require("../../utils/validate-schema");
const { SPEC_TYPES, SPEC_SCOPES } = require("../../models/product/category-model");

const text = (label, max) =>
  Joi.string().trim().min(1).max(max).messages({
    "string.base": `${label} must be a string`,
    "string.empty": `${label} is required`,
    "string.max": `${label} can't exceed ${max} characters`,
    "any.required": `${label} is required`,
  });

const name = text("name", 50).min(2).messages({ "string.min": "name must be at least 2 characters long" });
const icon = text("icon", 30);

const option = Joi.object({
  name: text("option name", 30).required(),
  values: Joi.array().items(text("option value", 30)).max(50).default([]),
  // product photos are grouped by this option's values; at most one option (checked by the model)
  photos: Joi.boolean().default(false),
});

const spec = Joi.object({
  name: text("spec name", 30).required(),
  type: Joi.string().valid(...SPEC_TYPES).default("text").messages({
    "any.only": `spec type must be one of ${SPEC_TYPES.join(", ")}`,
  }),
  values: Joi.array().items(text("spec value", 30)).max(100).default([]),
  // "product": one value for the whole product; "variant": each variant fills it in
  scope: Joi.string().valid(...SPEC_SCOPES).default("product").messages({
    "any.only": `spec scope must be one of ${SPEC_SCOPES.join(", ")}`,
  }),
  // a unit (e.g. "GB", "mAh") only makes sense for numbers
  unit: Joi.when("type", {
    is: "number",
    then: text("unit", 10),
    otherwise: Joi.any().forbidden().messages({ "any.unknown": "unit is only allowed for number specs" }),
  }),
  required: Joi.boolean().default(false),
  filterable: Joi.boolean().default(false),
});

const schemas = {
  category: Joi.object({ name: name.required(), icon: icon.required() }),
  subcategory: Joi.object({
    name: name.required(),
    icon: icon.required(),
    options: Joi.array().items(option).max(10).default([]),
    specs: Joi.array().items(spec).max(50).default([]),
  }),
  // updates: same fields, all optional, at least one
  updateCategory: Joi.object({ name, icon, isActive: Joi.boolean() }).min(1),
  updateSubcategory: Joi.object({
    name,
    icon,
    options: Joi.array().items(option).max(10),
    specs: Joi.array().items(spec).max(50),
    isActive: Joi.boolean(),
  }).min(1),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate };
