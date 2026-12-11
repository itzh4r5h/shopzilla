const Joi = require("joi");
const { CustomError } = require("../middlewares/error-middleware");

// ---------- shared fields ----------
const name = Joi.string().trim().min(3).max(50).required().messages({
  "string.base": "name must be a string",
  "string.empty": "name is required",
  "string.min": "name must be at least 3 characters",
  "string.max": "name can't exceed 50 characters",
  "any.required": "name is required",
});

const email = Joi.string().trim().lowercase().email().max(254).required().messages({
  "string.base": "email must be a string",
  "string.empty": "email is required",
  "string.email": "enter a valid email",
  "string.max": "enter a valid email",
  "any.required": "email is required",
});

// strength rules, used whenever a password is set
const password = Joi.string()
  .min(8)
  .max(20)
  .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])[a-zA-Z0-9!@#$%^&*]{8,20}$/)
  .required()
  .messages({
    "string.base": "password must be a string",
    "string.empty": "password is required",
    "string.min": "password must be at least 8 characters",
    "string.max": "password can't exceed 20 characters",
    "string.pattern.base":
      "password must have an uppercase letter, a lowercase letter, a number and a special character (!@#$%^&*)",
    "any.required": "password is required",
  });

// only checks a password was sent, so changing the strength rules never locks out old passwords
const currentPassword = Joi.string().max(128).required().messages({
  "string.base": "password must be a string",
  "string.empty": "password is required",
  "string.max": "invalid credentials",
  "any.required": "password is required",
});

// 6 digit otp
const otp = Joi.string().trim().pattern(/^\d{6}$/).required().messages({
  "string.base": "otp must be a string",
  "string.empty": "otp is required",
  "string.pattern.base": "otp must be 6 digits",
  "any.required": "otp is required",
});

// email verification token: 32 random bytes as hex = 64 characters
const token = Joi.string().trim().hex().length(64).required().messages({
  "string.base": "invalid verification link",
  "string.empty": "verification token is required",
  "string.hex": "invalid verification link",
  "string.length": "invalid verification link",
  "any.required": "verification token is required",
});

// ---------- schemas ----------
const schemas = {
  signup: Joi.object({ name, email, password }),
  signin: Joi.object({ email, password: currentPassword }),
  email: Joi.object({ email }), // resend verification, forgot password
  verifyEmail: Joi.object({ token }),
  resetPassword: Joi.object({ email, otp, password }),
  name: Joi.object({ name }),
  changeEmail: Joi.object({
    newEmail: email.messages({
      "string.empty": "new email is required",
      "any.required": "new email is required",
    }),
  }),
  otp: Joi.object({ otp }), // confirm email change
  createPassword: Joi.object({ newPassword: password }),
  updatePassword: Joi.object({
    oldPassword: currentPassword.messages({
      "string.empty": "old password is required",
      "any.required": "old password is required",
    }),
    newPassword: password,
  }),
};

// validates data against a schema; throws CustomError(400) with the first message,
// otherwise returns the cleaned value (trimmed, lowercased email, unknown keys removed)
const validate = (schemaName, data = {}) => {
  const { error, value } = schemas[schemaName].validate(data, {
    abortEarly: true,
    stripUnknown: true,
  });

  if (error) {
    throw new CustomError(error.details[0].message.replaceAll('"', ""), 400);
  }

  return value;
};

module.exports = { validate };
