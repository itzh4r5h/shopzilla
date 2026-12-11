const Joi = require("joi");
const { validateSchema } = require("../utils/validate-schema");
const { CART_LIMITS } = require("../models/cart-model");

const quantity = Joi.number().integer().min(1).max(CART_LIMITS.MAX_QUANTITY).messages({
  "number.base": "quantity must be a number",
  "number.integer": "quantity must be a whole number",
  "number.min": "quantity must be at least 1",
  "number.max": `you can buy at most ${CART_LIMITS.MAX_QUANTITY} of one item`,
  "any.required": "quantity is required",
});

const schemas = {
  addItem: Joi.object({
    variantId: Joi.string().hex().length(24).required().messages({
      "string.base": "invalid variant",
      "string.empty": "variant is required",
      "string.hex": "invalid variant",
      "string.length": "invalid variant",
      "any.required": "variant is required",
    }),
    quantity: quantity.default(1),
  }),
  updateItem: Joi.object({ quantity: quantity.required() }),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate };
