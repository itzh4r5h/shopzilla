const { sendResponse } = require("../utils/response");
const { IMAGE_LIMITS } = require("../utils/image-limits");

// friendlier messages for unique indexes (compound ones report their first field otherwise)
const DUPLICATE_MESSAGES = {
  optionKey: "a variant with these options already exists",
  sku: "this sku is already used",
  slug: "a category with this name already exists here",
  email: "email already exists",
  shopSlug: "this shop name is already taken",
};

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
    const fields = Object.keys(err.keyValue || {});
    const known = fields.find((field) => DUPLICATE_MESSAGES[field]);
    return [known ? DUPLICATE_MESSAGES[known] : `${fields[0] || "value"} already exists`, 409];
  }

  // mongoose validation error, show the first one
  if (err.name === "ValidationError") {
    return [Object.values(err.errors)[0].message, 400];
  }

  // optimistic concurrency: the document changed between reading and saving it
  if (err.name === "VersionError") {
    return ["this was changed by another request, please try again", 409];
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

  // multer upload limits
  if (err.code === "LIMIT_FILE_SIZE") {
    return [`an image can be at most ${IMAGE_LIMITS.MAX_SIZE_MB} MB`, 400];
  }
  if (err.code === "LIMIT_FILE_COUNT") {
    return [`at most ${IMAGE_LIMITS.MAX_PER_PRODUCT} images per upload`, 400];
  }
  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    return ["images sent in the wrong field", 400];
  }
  // too many fields or parts, or a field too long
  if (err.name === "MulterError") {
    return ["invalid upload", 400];
  }

  return null;
};

// unknown urls; also what non-admins get for admin urls, so those look like they don't exist
const notFound = (req, res, next) => next(new CustomError("invalid url", 404));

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

module.exports = { CustomError, errorMiddleware, notFound };
