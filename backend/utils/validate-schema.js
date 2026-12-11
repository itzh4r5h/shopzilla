const { CustomError } = require("../middlewares/error-middleware");

// validates data against a joi schema; throws CustomError(400) with the first message,
// otherwise returns the cleaned value (trimmed, converted, unknown keys removed)
const validateSchema = (schema, data = {}) => {
  const { error, value } = schema.validate(data, {
    abortEarly: true,
    stripUnknown: true,
  });

  if (error) {
    throw new CustomError(error.details[0].message.replaceAll('"', ""), 400);
  }

  return value;
};

module.exports = { validateSchema };
