const asyncHandler = require("../utils/async-handler");
const { User } = require("../models/user-model");
const { CustomError } = require("./error-middleware");
const { clearAuthCookie } = require("../utils/send-token");
const jwt = require("jsonwebtoken");

// invalid or expired jwt throws JsonWebTokenError / TokenExpiredError, which error.js turns into 401
exports.isUserAuthenticated = asyncHandler(async (req, res, next) => {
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
