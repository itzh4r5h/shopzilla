const Joi = require("joi");
const { validateSchema } = require("../../utils/validate-schema");
const { PRODUCT_STATUSES, MAX_OPTIONS } = require("../../models/product/product-model");

const text = (label, max) =>
  Joi.string().trim().min(1).max(max).messages({
    "string.base": `${label} must be a string`,
    "string.empty": `${label} is required`,
    "string.max": `${label} can't exceed ${max} characters`,
    "any.required": `${label} is required`,
  });

const objectId = (label) =>
  Joi.string().hex().length(24).messages({
    "string.base": `invalid ${label}`,
    "string.empty": `${label} is required`,
    "string.hex": `invalid ${label}`,
    "string.length": `invalid ${label}`,
    "any.required": `${label} is required`,
  });

// [{ name, value }] where value is text, a number or true/false; the models check it against the subcategory
const specs = Joi.array()
  .items(
    Joi.object({
      name: text("spec name", 30).required(),
      value: Joi.alternatives().try(text("spec value", 200), Joi.number(), Joi.boolean()).required().messages({
        "alternatives.match": "spec value must be text, a number or true/false",
        "any.required": "spec value is required",
      }),
    })
  )
  .max(50);

// what the seller sends; the model then checks options and specs against the subcategory
const fields = {
  name: text("name", 150).min(2).messages({ "string.min": "name should be at least 2 characters long" }),
  description: text("description", 10000)
    .min(10)
    .messages({ "string.min": "description should be at least 10 characters long" }),
  brand: text("brand", 50),
  category: objectId("category"),
  subcategory: objectId("subcategory"),
  options: Joi.array()
    .items(
      Joi.object({
        name: text("option name", 30).required(),
        values: Joi.array().items(text("option value", 30)).min(1).max(50).required().messages({
          "array.min": "every option needs at least one value",
          "any.required": "option values are required",
        }),
      })
    )
    .max(MAX_OPTIONS)
    .messages({ "array.max": `a product can have at most ${MAX_OPTIONS} options` }),
  specs,
};

const required = ["name", "description", "brand", "category", "subcategory"];

const schemas = {
  createProduct: Joi.object({
    ...fields,
    options: fields.options.default([]),
    specs: fields.specs.default([]),
  }).fork(required, (schema) => schema.required()),
  updateProduct: Joi.object(fields).min(1),
  productStatus: Joi.object({
    status: Joi.string()
      .valid(...PRODUCT_STATUSES)
      .required()
      .messages({
        "any.only": `status must be one of ${PRODUCT_STATUSES.join(", ")}`,
        "any.required": "status is required",
      }),
  }),
  review: Joi.object({
    rating: Joi.number().integer().min(1).max(5).required().messages({
      "number.base": "rating must be a number",
      "number.integer": "rating must be a whole number",
      "number.min": "rating must be between 1 and 5",
      "number.max": "rating must be between 1 and 5",
      "any.required": "rating is required",
    }),
    comment: text("comment", 2000).allow(""),
  }),
  // { option: "Colour", from: "Silver", to: "White" }. strict strings only, so no object
  // ({ "$ne": "" }) or number can reach a query; unknown keys are refused, not stripped
  renameOption: Joi.object({
    option: text("option", 30).required(),
    from: text("from", 30).required(),
    // no control or invisible format characters (zero-width, bidi overrides) in the new name
    to: text("to", 30)
      .required()
      .pattern(/^[^\p{Cc}\p{Cf}]+$/u)
      .messages({ "string.pattern.base": "to can't contain control or invisible characters" }),
  })
    .prefs({ stripUnknown: false })
    .messages({ "object.unknown": "{#label} is not allowed", "object.base": "invalid data" }),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate, specs };
