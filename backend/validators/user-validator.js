const Joi = require("joi");
const { validateSchema } = require("../utils/validate-schema");

const addressSchema = Joi.object({
  address: Joi.string().trim().max(255).required().messages({
    "string.base": "address must be a string",
    "string.empty": "address is required",
    "string.max": "address must be at most 255 characters",
    "any.required": "address is required",
  }),

  country: Joi.string().trim().max(85).required().messages({
    "string.base": "country must be a string",
    "string.empty": "country is required",
    "string.max": "country must be at most 85 characters",
    "any.required": "country is required",
  }),

  state: Joi.string().trim().max(85).required().messages({
    "string.base": "state must be a string",
    "string.empty": "state is required",
    "string.max": "state must be at most 85 characters",
    "any.required": "state is required",
  }),

  city: Joi.string().trim().max(85).required().messages({
    "string.base": "city must be a string",
    "string.empty": "city is required",
    "string.max": "city must be at most 85 characters",
    "any.required": "city is required",
  }),

  pinCode: Joi.string().trim().pattern(/^\d{6}$/).required().messages({
    "string.base": "pin code must be a string",
    "string.empty": "pin code is required",
    "string.pattern.base": "pin code must be exactly 6 digits",
    "any.required": "pin code is required",
  }),

  mobileNumber: Joi.string().trim().pattern(/^\d{10}$/).required().messages({
    "string.base": "mobile number must be a string",
    "string.empty": "mobile number is required",
    "string.pattern.base": "mobile number must be exactly 10 digits",
    "any.required": "mobile number is required",
  }),
});

// returns the cleaned address, throws CustomError(400) with the first message
const validateAddress = (data) => validateSchema(addressSchema, data);

// auth validations (signup, signin, password...) live in validators/auth-validator.js
module.exports = { validateAddress };
