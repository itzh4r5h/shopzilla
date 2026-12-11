const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const { User } = require("../models/user");
const { CustomError } = require("./error");
const { clearAuthCookie } = require("../utils/sendToken");
const jwt = require("jsonwebtoken");

// invalid or expired jwt throws JsonWebTokenError / TokenExpiredError, which error.js turns into 401
exports.isUserAuthenticated = catchAsyncErrors(async (req, res, next) => {
  const { token } = req.cookies;

  if (!token) {
    throw new CustomError("please sign in to continue", 401);
  }

  const { id } = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(id);

  // deleted account (or deleted by the unverified-user TTL)
  if (!user) {
    clearAuthCookie(res);
    throw new CustomError("account not found, please sign in again", 401);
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

// TODO: change email through otp is not reworked yet; this still uses the old otp fields
// and always fails. rebuild it on user.verifyOtp("emailChange", otp)
exports.isOtpValid = catchAsyncErrors(async (req, res, next) => {
  const { otp } = req.body;

  if (!otp || otp.toString().trim() === "") {
    return next(new CustomError("OTP is required", 400));
  }
  const user = await User.findOne({
    email: req.user.email,
    otp,
    otpExpire: { $gt: Date.now() },
  });

  if (!user) {
    return next(new CustomError("invalid OTP or OTP is expired", 404));
  }

  user.otp = undefined;
  user.otpExpire = undefined;
  user.resendOtpIn = undefined;
  await user.save({ validateBeforeSave: false });

  next();
});
