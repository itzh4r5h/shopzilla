const Joi = require("joi");
const { validateSchema } = require("../utils/validate-schema");
const { CART_LIMITS } = require("../models/cart-model");
const { FULFILMENT_STEPS } = require("../models/order-model");

const objectId = (label) =>
  Joi.string().hex().length(24).messages({
    "string.base": `invalid ${label}`,
    "string.empty": `${label} is required`,
    "string.hex": `invalid ${label}`,
    "string.length": `invalid ${label}`,
    "any.required": `${label} is required`,
  });

const razorpayField = (label) =>
  Joi.string().trim().max(100).required().messages({
    "string.base": `${label} is required`,
    "string.empty": `${label} is required`,
    "any.required": `${label} is required`,
  });

const schemas = {
  // checks out the cart, or with buyNow only that one item; addressId defaults to the default address
  checkout: Joi.object({
    addressId: objectId("address"),
    buyNow: Joi.object({
      variantId: objectId("variant").required(),
      quantity: Joi.number().integer().min(1).max(CART_LIMITS.MAX_QUANTITY).default(1).messages({
        "number.base": "quantity must be a number",
        "number.integer": "quantity must be a whole number",
        "number.min": "quantity must be at least 1",
        "number.max": `you can buy at most ${CART_LIMITS.MAX_QUANTITY} of one item`,
      }),
    }),
  }),

  // "confirmed" is set by the payment, sellers move the order through the later steps
  orderStatus: Joi.object({
    status: Joi.string()
      .valid(...FULFILMENT_STEPS.slice(1))
      .required()
      .messages({
        "any.only": `status must be one of ${FULFILMENT_STEPS.slice(1).join(", ")}`,
        "any.required": "status is required",
      }),
  }),

  // ?by=year | month (of ?year) | day (of ?month in ?year); year and month default to now
  earnings: Joi.object({
    by: Joi.string().valid("year", "month", "day").default("month").messages({
      "any.only": "by must be year, month or day",
    }),
    year: Joi.number()
      .integer()
      .min(2000)
      .max(9999)
      .default(() => new Date().getFullYear())
      .messages({ "number.base": "year must be a number", "number.integer": "invalid year", "number.min": "invalid year", "number.max": "invalid year" }),
    month: Joi.number()
      .integer()
      .min(1)
      .max(12)
      .default(() => new Date().getMonth() + 1)
      .messages({ "number.base": "month must be a number", "number.integer": "month must be 1 to 12", "number.min": "month must be 1 to 12", "number.max": "month must be 1 to 12" }),
  }),

  verifyPayment: Joi.object({
    razorpay_order_id: razorpayField("razorpay order id"),
    razorpay_payment_id: razorpayField("razorpay payment id"),
    razorpay_signature: razorpayField("razorpay signature"),
  }),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate };
