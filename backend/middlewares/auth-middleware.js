const asyncHandler = require("../utils/async-handler");
const { User } = require("../models/user-model");
const { CustomError, notFound } = require("./error-middleware");
const { clearAuthCookie } = require("../utils/send-token");
const jwt = require("jsonwebtoken");

// the signed in user. invalid or expired jwt throws JsonWebTokenError / TokenExpiredError,
// which the error middleware turns into 401
const authenticate = async (req, res) => {
  const { token } = req.cookies;

  if (!token) {
    throw new CustomError("please sign in to continue", 401);
  }

  const { id, iat } = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(id);

  // deleted account (or deleted by the unverified-user TTL)
  if (!user) {
    clearAuthCookie(res);
    throw new CustomError("account not found, please sign in again", 401);
  }

  // password changed after this session started (e.g. reset on another device)
  if (user.isTokenIssuedBeforePasswordChange(iat)) {
    clearAuthCookie(res);
    throw new CustomError("password was changed, please sign in again", 401);
  }

  return user;
};

const isAuthError = (err) => err instanceof CustomError || err instanceof jwt.JsonWebTokenError;

exports.isUserAuthenticated = asyncHandler(async (req, res, next) => {
  req.user = await authenticate(req, res);
  next();
});

// admin urls don't exist for anyone else: signed out, a bad session or another role
// all get the same 404 as an unknown url. other errors (e.g. database down) still go through
exports.adminOnly = asyncHandler(async (req, res, next) => {
  const user = await authenticate(req, res).catch((err) => {
    if (isAuthError(err)) return null;
    throw err;
  });

  if (user?.role !== "admin") {
    return notFound(req, res, next);
  }

  req.user = user;
  next();
});

exports.authorizedRoles = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new CustomError(`role "${req.user.role}" is not authorized`, 403));
    }
    next();
  };
};
