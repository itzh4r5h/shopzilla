const Joi = require("joi");

const joiAddressValidator = (data) => {
  const schema = Joi.object({
    address: Joi.string().trim().max(255).required().messages({
      "string.empty": "address is required",
      "string.max": "address must be at most 255 characters",
    }),

    country: Joi.string().trim().max(85).required().messages({
      "string.empty": "country is required",
      "string.max": "country must be at most 85 characters",
    }),

    state: Joi.string().trim().max(85).required().messages({
      "string.empty": "state is required",
      "string.max": "state must be at most 85 characters",
    }),

    city: Joi.string().trim().max(85).required().messages({
      "string.empty": "city is required",
      "string.max": "city must be at most 85 characters",
    }),

    pinCode: Joi.string()
      .length(6)
      .pattern(/^[0-9]+$/)
      .required()
      .messages({
        "string.empty": "pin code is required",
        "string.length": "pin code must be exactly 6 digits",
        "string.pattern.base": "pin code must contain only digits",
      }),

    mobileNumber: Joi.string()
      .length(10)
      .pattern(/^[0-9]+$/)
      .required()
      .messages({
        "string.empty": "mobile number is required",
        "string.length": "mobile number must be exactly 10 digits",
        "string.pattern.base": "moile number must contain only digits",
      }),
  });
  const { error } = schema.validate(data);
  return error;
};

// auth validations (signup, signin, password...) live in validators/auth-validator.js
module.exports = { joiAddressValidator };
