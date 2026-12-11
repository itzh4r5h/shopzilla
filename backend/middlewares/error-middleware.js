const { sendResponse } = require("../utils/response");

class CustomError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

// turns known library errors into a message + status code, returns null if unknown
const mapKnownError = (err) => {
  // invalid mongodb id
  if (err.name === "CastError") {
    return [`invalid ${err.path}`, 400];
  }

  // mongodb duplicate key error
  if (err.code === 11000) {
    const [field] = Object.keys(err.keyValue || {});
    return [`${field || "value"} already exists`, 409];
  }

  // mongoose validation error, show the first one
  if (err.name === "ValidationError") {
    return [Object.values(err.errors)[0].message, 400];
  }

  if (err.name === "JsonWebTokenError") {
    return ["invalid session, please sign in", 401];
  }

  if (err.name === "TokenExpiredError") {
    return ["session expired, please sign in", 401];
  }

  // malformed json in the request body
  if (err.type === "entity.parse.failed") {
    return ["invalid data", 400];
  }

  // multer file size limit
  if (err.code === "LIMIT_FILE_SIZE") {
    return [`file size should not exceed ${process.env.IMAGE_MAX_SIZE_IN_MB} MB`, 400];
  }

  return null;
};

const errorMiddleware = (err, req, res, next) => {
  if (err instanceof CustomError) {
    return sendResponse(res, err.statusCode, { message: err.message });
  }

  const known = mapKnownError(err);
  if (known) {
    const [message, statusCode] = known;
    return sendResponse(res, statusCode, { message });
  }

  // unexpected error: log it, but don't leak internals to the client
  console.error(err);
  return sendResponse(res, 500, { message: "internal server error" });
};

module.exports = { CustomError, errorMiddleware };
