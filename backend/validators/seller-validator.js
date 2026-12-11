const Joi = require("joi");
const { validateSchema } = require("../utils/validate-schema");

const text = (label, min, max) =>
  Joi.string().trim().min(min).max(max).messages({
    "string.base": `${label} must be a string`,
    "string.empty": `${label} is required`,
    "string.min": `${label} should be at least ${min} characters long`,
    "string.max": `${label} can't exceed ${max} characters`,
    "any.required": `${label} is required`,
  });

const digits = (label, count) =>
  Joi.string().trim().pattern(new RegExp(`^\\d{${count}}$`)).required().messages({
    "string.base": `${label} must be a string`,
    "string.empty": `${label} is required`,
    "string.pattern.base": `${label} must be exactly ${count} digits`,
    "any.required": `${label} is required`,
  });

const schemas = {
  application: Joi.object({
    shopName: text("shop name", 3, 60)
      .pattern(/[a-z0-9]/i)
      .required()
      .messages({ "string.pattern.base": "shop name must contain letters or digits" }),
    description: text("shop description", 20, 1000).required(),
    phone: digits("phone number", 10),
    address: Joi.object({
      address: text("shop address", 1, 255).required(),
      city: text("city", 1, 85).required(),
      state: text("state", 1, 85).required(),
      country: text("country", 1, 85).required(),
      pinCode: digits("pin code", 6),
    })
      .required()
      .messages({ "object.base": "shop address is required", "any.required": "shop address is required" }),
  }),

  decision: Joi.object({
    status: Joi.string().valid("approved", "rejected").required().messages({
      "any.only": "status must be approved or rejected",
      "any.required": "status is required",
    }),
    reason: Joi.when("status", {
      is: "rejected",
      then: text("reason", 5, 500).required().messages({ "any.required": "give a reason for rejecting" }),
      otherwise: Joi.forbidden().messages({ "any.unknown": "a reason is only given when rejecting" }),
    }),
  }),
};

const validate = (schemaName, data) => validateSchema(schemas[schemaName], data);

module.exports = { validate };
