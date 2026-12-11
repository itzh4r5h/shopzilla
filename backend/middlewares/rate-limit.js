const { rateLimit } = require("express-rate-limit");
const { sendResponse } = require("../utils/response");

const MINUTE = 60 * 1000;

// same response shape as every other route; express-rate-limit also sets the Retry-After header
const handler = (req, res, next, options) => {
  const minutes = Math.ceil(options.windowMs / MINUTE);
  sendResponse(res, options.statusCode, {
    message: `too many requests, please try again in ${minutes} minutes`,
  });
};

// in-memory store: counts are per server process (fine for a single instance)
const limiter = (windowMs, limit) =>
  rateLimit({ windowMs, limit, standardHeaders: "draft-7", legacyHeaders: false, handler });

// logged out auth routes (signup, signin, verify, resend, forgot/reset password), per ip.
// stops one client hammering many accounts; the per-account lockout in the user model handles a single account
const authLimiter = limiter(15 * MINUTE, 20);

module.exports = { authLimiter };
