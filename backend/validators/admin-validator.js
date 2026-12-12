const Joi = require("joi");
const { validateSchema } = require("../utils/validate-schema");

// roles an admin can switch a user between (admins aren't made or unmade here)
const SWITCHABLE_ROLES = ["user", "seller"];

const productLimit = (label) =>
  Joi.number().integer().min(0).max(100000).messages({
    "number.base": `${label} must be a number`,
    "number.integer": `${label} must be a whole number`,
    "number.min": `${label} can't be negative`,
    "number.max": `${label} can't exceed 100000`,
    "any.required": `${label} is required`,
  });

const schemas = {
  role: Joi.object({
    role: Joi.string()
      .valid(...SWITCHABLE_ROLES)
      .required()
      .messages({
        "any.only": `role must be one of ${SWITCHABLE_ROLES.join(", ")}`,
        "any.required": "role is required",
      }),
  }),

  // null puts the seller back on the platform limit
  sellerProductLimit: Joi.object({
    maxProducts: productLimit("product limit").allow(null).required(),
  }),

  settings: Joi.object({
    maxProductsPerSeller: productLimit("product limit per seller"),
  })
    .min(1)
    .messages({ "object.min": "nothing to update" }),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate, SWITCHABLE_ROLES };
