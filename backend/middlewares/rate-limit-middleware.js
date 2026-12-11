const { rateLimit } = require("express-rate-limit");
const { RateLimit } = require("../models/rate-limit-model");
const { sendResponse } = require("../utils/response");

const MINUTE = 60 * 1000;

// express-rate-limit store that keeps the counts in mongodb, so they survive restarts
// and are shared by every server instance
class MongoStore {
  constructor(prefix) {
    this.prefix = prefix;
    this.localKeys = false;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  id(key) {
    return `${this.prefix}:${key}`;
  }

  // one query: count the hit, or start a new window if the old one is over
  async increment(key) {
    const now = new Date();
    const windowOver = { $not: [{ $gt: ["$resetAt", now] }] }; // also true when there is no window yet

    const doc = await RateLimit.findOneAndUpdate(
      { _id: this.id(key) },
      [
        {
          $set: {
            hits: { $cond: [windowOver, 1, { $add: ["$hits", 1] }] },
            resetAt: { $cond: [windowOver, new Date(now.getTime() + this.windowMs), "$resetAt"] },
          },
        },
      ],
      { upsert: true, new: true }
    ).lean();

    return { totalHits: doc.hits, resetTime: doc.resetAt };
  }

  async decrement(key) {
    await RateLimit.updateOne({ _id: this.id(key) }, { $inc: { hits: -1 } });
  }

  async resetKey(key) {
    await RateLimit.deleteOne({ _id: this.id(key) });
  }
}

// same response shape as every other route; express-rate-limit also sets the Retry-After header
const handler = (req, res, next, options) => {
  const minutes = Math.ceil(options.windowMs / MINUTE);
  sendResponse(res, options.statusCode, {
    message: `too many requests, please try again in ${minutes} minutes`,
  });
};

// prefix keeps the counts of different limiters apart
const limiter = (prefix, windowMs, limit) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store: new MongoStore(prefix),
    handler,
  });

// logged out auth routes (signup, signin, verify, resend, forgot/reset password), per ip.
// stops one client hammering many accounts; the per-account lockout in the user model handles a single account
const authLimiter = limiter("auth", 15 * MINUTE, 20);

module.exports = { authLimiter };
