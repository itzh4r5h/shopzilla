const mongoose = require("mongoose");

// one document per limiter + client (ip), counts its requests in the current window
const rateLimitSchema = new mongoose.Schema(
  {
    _id: String, // "<limiter prefix>:<client key>"
    hits: { type: Number, default: 0 },
    resetAt: { type: Date, required: true },
  },
  { versionKey: false }
);

// TTL: mongodb deletes the document once its window is over
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

const RateLimit = mongoose.model("RateLimit", rateLimitSchema);

module.exports = { RateLimit };
