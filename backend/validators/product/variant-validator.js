const Joi = require("joi");
const { validateSchema } = require("../../utils/validate-schema");
const { specs } = require("./product-validator");

const money = (label) =>
  Joi.number().min(0).precision(2).messages({
    "number.base": `${label} must be a number`,
    "number.min": `${label} can't be negative`,
    "any.required": `${label} is required`,
  });

// the model checks optionValues against the product's options, specs against the subcategory's
// variant-scope specs, and mrp >= price
const fields = {
  optionValues: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().trim().min(1).max(30).required(),
        value: Joi.string().trim().min(1).max(30).required(),
      }).messages({
        "string.empty": "option name and value are required",
        "any.required": "option name and value are required",
      })
    )
    .max(3),
  sku: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z0-9-]{3,40}$/)
    .messages({ "string.pattern.base": "sku can have 3 to 40 letters, digits and dashes" }),
  price: money("price"),
  mrp: money("mrp").allow(null),
  stock: Joi.number().integer().min(0).messages({
    "number.base": "stock must be a number",
    "number.integer": "stock must be a whole number",
    "number.min": "stock can't be negative",
    "any.required": "stock is required",
  }),
  isActive: Joi.boolean(),
  specs,
};

const schemas = {
  createVariant: Joi.object({
    ...fields,
    optionValues: fields.optionValues.default([]),
    specs: fields.specs.default([]),
    price: fields.price.required(),
    stock: fields.stock.default(0),
  }),
  updateVariant: Joi.object(fields).min(1),
  stock: Joi.object({ stock: fields.stock.required() }),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate };
