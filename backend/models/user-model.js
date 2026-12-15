const mongoose = require("mongoose");
const validator = require("validator");
const { createHashWithCrypto } = require("../utils/helpers");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

// =========================== CONSTANTS ====================================
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const UNVERIFIED_USER_TTL = 7 * DAY; // unverified users are deleted after this
const EMAIL_VERIFICATION_EXPIRY = 1 * DAY; // verification link lifetime
const OTP_EXPIRY = 10 * MINUTE; // otp lifetime
const RESEND_COOLDOWN = 1 * MINUTE; // wait before another email can be sent
const MAX_OTP_ATTEMPTS = 5; // wrong otp tries before it is invalidated
const MAX_LOGIN_ATTEMPTS = 5; // wrong passwords before the account is locked
const LOGIN_LOCK_TIME = 15 * MINUTE; // how long the account stays locked

const OTP_PURPOSES = ["passwordReset", "emailChange"];
const RESEND_PURPOSES = ["emailVerification", ...OTP_PURPOSES];

// =========================== SCHEMA ====================================
const USER_ROLES = ["user", "seller", "admin"];

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "name is required"],
    trim: true,
    minLength: [3, "name should be at least 3 characters long"],
    maxLength: [50, "name can not exceed 50 characters"],
  },
  email: {
    type: String,
    unique: true,
    required: [true, "email is required"],
    trim: true,
    lowercase: true,
    validate: [validator.isEmail, "enter a valid email"],
  },
  password: {
    type: String,
    required: [
      function() {
        // unverified users set it when they verify, google users can exist without one
        return this.isVerified && !this.googleId;
      },
      "password is required",
    ],
    minLength: [8, "password should be at least 8 characters long"],
    trim: true,
    select: false,
  },

  // google account id ("sub" from google profile), set when signed up or linked with google
  googleId: {
    type: String,
    select: false,
  },

  profilePic: {
    url: String,
    fileId: String,
  },

  isVerified: {
    type: Boolean,
    default: false,
  },

  // mongodb deletes the user at this time if still unverified (see TTL index below)
  unverifiedExpiresAt: Date,

  // ---------- email verification link (sent on signup) ----------
  emailVerification: {
    tokenHash: { type: String, select: false },
    expiresAt: Date,
    resendAvailableAt: Date,
  },

  // ---------- forgot password through otp ----------
  passwordReset: {
    otpHash: { type: String, select: false },
    expiresAt: Date,
    attempts: { type: Number, default: 0 },
    resendAvailableAt: Date,
  },

  // ---------- change email through otp (sent to the new email) ----------
  emailChange: {
    newEmail: {
      type: String,
      trim: true,
      lowercase: true,
      validate: [validator.isEmail, "enter a valid email"],
    },
    otpHash: { type: String, select: false },
    expiresAt: Date,
    attempts: { type: Number, default: 0 },
    resendAvailableAt: Date,
  },

  // ---------- brute force protection on sign in ----------
  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: Date,

  // sessions (jwt) issued before this are rejected, so changing the password signs out everywhere
  passwordChangedAt: Date,

  orderedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],

  role: {
    type: String,
    enum: USER_ROLES,
    default: "user",
  },
  
  shippingAddress: [
    {
      address: {
        type: String,
        trim: true,
        maxLength: [255, "address cannot exceed 255 characters"],
        required: [true, "address is required"],
      },
      city: {
        type: String,
        trim: true,
        required: [true, "city is required"],
        maxLength: [85, "city cannot exceed 85 characters"],
      },
      state: {
        type: String,
        trim: true,
        required: [true, "state is required"],
        maxLength: [85, "state cannot exceed 85 characters"],
      },
      country: {
        type: String,
        trim: true,
        required: [true, "country is required"],
        maxLength: [85, "country cannot exceed 85 characters"],
      },
      pinCode: {
        type: Number,
        required: [true, "pin-code is required"],
      },
      mobileNumber: {
        type: Number,
        required: [true, "mobile number is required"],
      },
      // exactly one address is the default (used for orders), kept by the address controller
      isDefault: {
        type: Boolean,
        default: false,
      },
    },
  ],
}, { timestamps: true });

// =========================== INDEXES ====================================

// googleId is unique, but only among users who have one
userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: "string" } } }
);

// TTL: mongodb deletes unverified users once unverifiedExpiresAt has passed.
// the partial filter means a verified user is never deleted, even if the date is still set
userSchema.index(
  { unverifiedExpiresAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { isVerified: false } }
);

// =========================== SERIALIZATION ====================================
// fields that must never be sent to the client, removed whenever a user is converted to json
const PRIVATE_FIELDS = [
  "password",
  "googleId",
  "unverifiedExpiresAt",
  "emailVerification",
  "passwordReset",
  "emailChange",
  "failedLoginAttempts",
  "lockUntil",
  "passwordChangedAt",
  "__v",
];

userSchema.set("toJSON", {
  transform: (doc, ret) => {
    PRIVATE_FIELDS.forEach((field) => delete ret[field]);
    return ret;
  },
});

// =========================== HOOKS ====================================
// note: these run on save() only, not on findByIdAndUpdate/updateOne

userSchema.pre("save", async function() {
  // new unverified user gets a deletion date, verified user loses it
  if (this.isNew && !this.isVerified && !this.unverifiedExpiresAt) {
    this.unverifiedExpiresAt = new Date(Date.now() + UNVERIFIED_USER_TTL);
  }
  if (this.isVerified && this.unverifiedExpiresAt) {
    this.unverifiedExpiresAt = undefined;
  }

  if (this.isModified("password")) {
    // hash password only when it is set or changed
    if (this.password) {
      this.password = await bcrypt.hash(this.password, 10);
    }
    // existing sessions become invalid (not for a new user, they have none)
    if (!this.isNew) {
      this.passwordChangedAt = new Date();
    }
  }
});

// =========================== HELPERS ====================================

const safeEqual = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
};

const assertPurpose = (purpose, allowed) => {
  if (!allowed.includes(purpose)) {
    throw new Error(`invalid purpose "${purpose}"`);
  }
};

// =========================== USER METHODS ====================================

// JWT Token
userSchema.methods.getJWTToken = function() {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
};

// true if the jwt (its "iat", in seconds) was issued before the last password change.
// compared in whole seconds so a token issued right after the change stays valid
userSchema.methods.isTokenIssuedBeforePasswordChange = function(iat) {
  if (!this.passwordChangedAt) return false;
  return iat < Math.floor(this.passwordChangedAt.getTime() / 1000);
};

// comparing the entered password and user original password (query with .select("+password"))
userSchema.methods.comparePassword = async function(password) {
  if (!this.password) return false;
  return await bcrypt.compare(password, this.password);
};

// ---------- rate limit: cooldown between emails ----------

// seconds left before another email of this purpose can be sent, 0 = can send now
userSchema.methods.getResendWaitSeconds = function(purpose) {
  assertPurpose(purpose, RESEND_PURPOSES);
  const availableAt = this[purpose]?.resendAvailableAt;
  if (!availableAt) return 0;
  const msLeft = new Date(availableAt).getTime() - Date.now();
  return msLeft > 0 ? Math.ceil(msLeft / 1000) : 0;
};

// starts the resend cooldown in one query, only if it has passed, so parallel requests
// can't send more than one email. returns the user, or null if no user matches the
// filter or the cooldown is still running
userSchema.statics.claimResend = function(filter, purpose) {
  assertPurpose(purpose, RESEND_PURPOSES);
  const now = new Date();
  const field = `${purpose}.resendAvailableAt`;

  return this.findOneAndUpdate(
    { ...filter, $or: [{ [field]: null }, { [field]: { $lte: now } }] },
    { $set: { [field]: new Date(now.getTime() + RESEND_COOLDOWN) } },
    { new: true }
  );
};

// ---------- email verification link ----------

// returns the raw token to put in the link, only its hash is stored
userSchema.methods.createEmailVerificationToken = function() {
  const token = crypto.randomBytes(32).toString("hex");
  this.emailVerification = {
    tokenHash: createHashWithCrypto(token),
    expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY),
    resendAvailableAt: new Date(Date.now() + RESEND_COOLDOWN),
  };
  return token;
};

// marks the email verified and clears the link (save() also clears unverifiedExpiresAt)
userSchema.methods.markEmailVerified = function() {
  this.isVerified = true;
  this.emailVerification = undefined;
};

// finds the unverified user that owns a valid (not expired) verification token
userSchema.statics.findByEmailVerificationToken = function(token) {
  return this.findOne({
    "emailVerification.tokenHash": createHashWithCrypto(String(token)),
    "emailVerification.expiresAt": { $gt: new Date() },
    isVerified: false,
  });
};

// ---------- otp: forgot password / change email ----------

// purpose: "passwordReset" | "emailChange" (newEmail required for emailChange)
// returns the 6 digit otp to email, only its hash is stored
userSchema.methods.createOtp = function(purpose, newEmail) {
  assertPurpose(purpose, OTP_PURPOSES);
  if (purpose === "emailChange" && !newEmail) {
    throw new Error("new email is required for email change otp");
  }

  const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
  this[purpose] = {
    ...(purpose === "emailChange" && { newEmail }),
    otpHash: createHashWithCrypto(otp),
    expiresAt: new Date(Date.now() + OTP_EXPIRY),
    attempts: 0,
    resendAvailableAt: new Date(Date.now() + RESEND_COOLDOWN),
  };
  return otp;
};

// counts this guess BEFORE the otp is checked, in one query, so parallel requests can't
// get more than MAX_OTP_ATTEMPTS guesses. returns the user with the otp hash loaded,
// or null if no user matches, no otp was requested or no attempts are left
userSchema.statics.claimOtpAttempt = function(filter, purpose) {
  assertPurpose(purpose, OTP_PURPOSES);

  return this.findOneAndUpdate(
    {
      ...filter,
      [`${purpose}.otpHash`]: { $exists: true },
      [`${purpose}.attempts`]: { $lt: MAX_OTP_ATTEMPTS },
    },
    { $inc: { [`${purpose}.attempts`]: 1 } },
    { new: true }
  ).select(`+${purpose}.otpHash`);
};

// checks the otp of a user returned by claimOtpAttempt (the attempt is already counted), then call save()
// returns { valid: true[, newEmail] } or { valid: false, reason, attemptsLeft }
// reason: "not_requested" | "expired" | "too_many_attempts" | "invalid"
userSchema.methods.verifyOtp = function(purpose, otp) {
  assertPurpose(purpose, OTP_PURPOSES);
  const data = this[purpose];

  if (!data?.otpHash) {
    return { valid: false, reason: "not_requested" };
  }

  if (!data.expiresAt || data.expiresAt.getTime() <= Date.now()) {
    this.clearOtp(purpose);
    return { valid: false, reason: "expired" };
  }

  if (!safeEqual(createHashWithCrypto(String(otp)), data.otpHash)) {
    const attemptsLeft = MAX_OTP_ATTEMPTS - (data.attempts || 0);
    if (attemptsLeft <= 0) {
      this.clearOtp(purpose);
      return { valid: false, reason: "too_many_attempts" };
    }
    return { valid: false, reason: "invalid", attemptsLeft };
  }

  // keep newEmail for the caller before clearing
  const result = { valid: true };
  if (purpose === "emailChange") result.newEmail = data.newEmail;
  this.clearOtp(purpose);
  return result;
};

// removes the otp but keeps the resend cooldown so it can't be spammed
userSchema.methods.clearOtp = function(purpose) {
  assertPurpose(purpose, OTP_PURPOSES);
  const resendAvailableAt = this[purpose]?.resendAvailableAt;
  this[purpose] = resendAvailableAt ? { resendAvailableAt } : undefined;
};

// ---------- brute force protection on sign in ----------

userSchema.methods.isLocked = function() {
  return !!(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

// counts this sign in attempt BEFORE the password is compared, in one query, so parallel
// requests can't get more than MAX_LOGIN_ATTEMPTS guesses. the attempt that reaches the
// limit locks the account right away; a correct password clears it (resetLoginAttempts).
// returns the user with the password loaded, or null if no user matches or it is locked
userSchema.statics.claimLoginAttempt = function(filter) {
  const now = new Date();

  return this.findOneAndUpdate(
    // not locked, or the lock has run out (null also matches a missing field)
    { ...filter, $or: [{ lockUntil: null }, { lockUntil: { $lte: now } }] },
    [
      {
        $set: {
          // an expired lock starts a fresh count
          failedLoginAttempts: {
            $cond: [
              { $eq: [{ $type: "$lockUntil" }, "date"] },
              1,
              { $add: [{ $ifNull: ["$failedLoginAttempts", 0] }, 1] },
            ],
          },
        },
      },
      {
        $set: {
          lockUntil: {
            $cond: [
              { $gte: ["$failedLoginAttempts", MAX_LOGIN_ATTEMPTS] },
              new Date(now.getTime() + LOGIN_LOCK_TIME),
              null,
            ],
          },
        },
      },
    ],
    { new: true }
  ).select("+password");
};

// clears the failed attempts and the lock, e.g. after a correct password or a password reset
userSchema.statics.resetLoginAttempts = function(userId) {
  return this.updateOne({ _id: userId }, { $set: { failedLoginAttempts: 0, lockUntil: null } });
};

const User = mongoose.model("User", userSchema);

// limits shared with controllers and email templates, so the numbers live in one place
const AUTH_LIMITS = {
  EMAIL_VERIFICATION_EXPIRY_HOURS: EMAIL_VERIFICATION_EXPIRY / (60 * MINUTE),
  OTP_EXPIRY_MINS: OTP_EXPIRY / MINUTE,
  RESEND_COOLDOWN_SECS: RESEND_COOLDOWN / 1000,
  MAX_OTP_ATTEMPTS,
  UNVERIFIED_USER_TTL_DAYS: UNVERIFIED_USER_TTL / DAY,
};

module.exports = { User, AUTH_LIMITS, USER_ROLES };
