const { FRONTEND_URL } = require("../config/env");
const { CustomError } = require("./error-middleware");

// csrf guard: a request that changes something must come from our frontend.
// browsers always send Origin on cross-site POST/PUT/PATCH/DELETE (and can't fake it), so a form
// or script on another site is rejected here. Referer is the fallback when Origin is missing.
// with neither header it isn't a browser request from another site (e.g. curl), so it passes:
// csrf needs a victim's browser to attach the cookie

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];
const ALLOWED_ORIGIN = new URL(FRONTEND_URL).origin;

// "https://a.com/x?y" -> "https://a.com"; null for anything that isn't a url (e.g. Origin: null)
const originOf = (value) => {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

const sameOriginOnly = (req, res, next) => {
  if (SAFE_METHODS.includes(req.method)) {
    return next();
  }

  const source = req.get("origin") ?? req.get("referer");
  if (source !== undefined && originOf(source) !== ALLOWED_ORIGIN) {
    return next(new CustomError("request blocked: it didn't come from the shopzilla site", 403));
  }

  next();
};

module.exports = { sameOriginOnly };
