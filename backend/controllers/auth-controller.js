const { FRONTEND_URL } = require("../config/env");
const { User, AUTH_LIMITS } = require("../models/user-model");
const { CustomError } = require("../middlewares/error-middleware");
const asyncHandler = require("../utils/async-handler");
const { sendToken, setAuthCookie, clearAuthCookie } = require("../utils/send-token");
const { sendResponse } = require("../utils/response");
const {
  tooManyRequests,
  claimResendOrThrow,
  saveAndSendEmail,
  verifyOtpOrThrow,
  emailSentResponse,
} = require("../utils/auth-helpers");
const { validate } = require("../validators/auth-validator");
const { emailVerification } = require("../email-templates/email-verification");
const { forgotPasswordOtp } = require("../email-templates/forgot-password-otp");

// same answer whether the account exists or not, so emails can't be checked one by one
const GENERIC_EMAIL_SENT = "if an account exists for this email, we have sent an email to it";

// what an unverified account must do, shown on sign up and sign in
const VERIFY_TO_SET_PASSWORD =
  "open the link in your email (or request a new one) to verify it and set your password";

// =========================== HELPERS ====================================

const accountLocked = (res, lockUntil) =>
  tooManyRequests(
    res,
    Math.ceil((lockUntil.getTime() - Date.now()) / 1000),
    (secs) => `too many failed attempts, try again in ${Math.ceil(secs / 60)} minutes`
  );

const sendVerificationEmail = (user) => {
  const token = user.createEmailVerificationToken();

  return saveAndSendEmail(user, "emailVerification", {
    subject: "Verify your ShopZilla account",
    html: emailVerification({
      name: user.name,
      verificationUrl: `${FRONTEND_URL}/verify-email?token=${token}`,
      resendUrl: `${FRONTEND_URL}/verify-email/resend`,
      expiresInHours: AUTH_LIMITS.EMAIL_VERIFICATION_EXPIRY_HOURS,
      deleteAfterDays: AUTH_LIMITS.UNVERIFIED_USER_TTL_DAYS,
    }),
  });
};

const sendPasswordResetOtp = (user) => {
  const otp = user.createOtp("passwordReset");

  return saveAndSendEmail(user, "passwordReset", {
    subject: "Your ShopZilla password reset code",
    html: forgotPasswordOtp({
      name: user.name,
      otp,
      expiresInMins: AUTH_LIMITS.OTP_EXPIRY_MINS,
      maxAttempts: AUTH_LIMITS.MAX_OTP_ATTEMPTS,
    }),
  });
};

// google names can be short or long, the model wants 3 to 50 characters
const nameFromGoogle = (name, email) => {
  const trimmed = (name || "").trim();
  return (trimmed.length >= 3 ? trimmed : email.split("@")[0]).slice(0, 50);
};

// ====================== SIGN UP (no password, no login, sends verification link) =============================
exports.signUpUser = asyncHandler(async (req, res) => {
  const { name, email } = validate("signup", req.body);

  const existing = await User.findOne({ email });

  if (existing?.isVerified) {
    throw new CustomError("account already exists, please sign in", 409);
  }

  // unverified account: the owner proves the email with the link and sets the password there
  if (existing) {
    throw new CustomError(`account already exists but is not verified, ${VERIFY_TO_SET_PASSWORD}`, 409);
  }

  const user = new User({ name, email });
  await sendVerificationEmail(user);

  emailSentResponse(res, 201, "account created, verification link sent to your email", email);
});

// ====================== VERIFY EMAIL (sets the password, logs the user in) =============================
// the password is set only here, by whoever opened the link, i.e. the owner of the inbox
exports.verifyEmail = asyncHandler(async (req, res) => {
  const { token, password } = validate("verifyEmail", req.body);

  const user = await User.findByEmailVerificationToken(token).select("+password");

  if (!user) {
    throw new CustomError("verification link is invalid or expired", 400);
  }

  user.password = password;
  user.markEmailVerified();
  await user.save({ validateBeforeSave: false });

  sendToken(res, user, 200, "email verified");
});

// ====================== RESEND VERIFICATION LINK (no auth) =============================
exports.resendVerificationEmail = asyncHandler(async (req, res) => {
  const { email } = validate("email", req.body);

  const user = await claimResendOrThrow(res, { email, isVerified: false }, "emailVerification");

  if (user) {
    await sendVerificationEmail(user);
  }

  emailSentResponse(res, 200, GENERIC_EMAIL_SENT, email);
});

// ====================== SIGN IN =============================
exports.signInUser = asyncHandler(async (req, res) => {
  const { email, password } = validate("signin", req.body);

  // counts the attempt before the password is checked (atomic), null = no user or locked
  const user = await User.claimLoginAttempt({ email });

  if (!user) {
    const existing = await User.findOne({ email });
    if (existing?.isLocked()) {
      throw accountLocked(res, existing.lockUntil);
    }
    throw new CustomError("invalid credentials", 401);
  }

  if (!user.password) {
    // unverified accounts have no password yet, they set it when they verify
    // (signup already tells anyone that an email is unverified, so this reveals nothing new)
    // the attempt isn't counted: there is no password to guess, and a lock would hide this message
    if (!user.isVerified) {
      await User.resetLoginAttempts(user._id);
      throw new CustomError(`your email is not verified, ${VERIFY_TO_SET_PASSWORD}`, 403);
    }
    throw new CustomError("this account uses google, please sign in with google", 400);
  }

  if (!(await user.comparePassword(password))) {
    // this was the attempt that hit the limit
    if (user.isLocked()) {
      throw accountLocked(res, user.lockUntil);
    }
    throw new CustomError("invalid credentials", 401);
  }

  await User.resetLoginAttempts(user._id);

  sendToken(res, user, 200, "signed in");
});

// ====================== FORGOT PASSWORD (sends otp) =============================
exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = validate("email", req.body);

  // only verified accounts can reset; google-only accounts get one too, so they can create a password
  const user = await claimResendOrThrow(res, { email, isVerified: true }, "passwordReset");

  if (user) {
    await sendPasswordResetOtp(user);
  }

  emailSentResponse(res, 200, GENERIC_EMAIL_SENT, email);
});

// ====================== RESET PASSWORD (with otp) =============================
exports.resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, password } = validate("resetPassword", req.body);

  const { user } = await verifyOtpOrThrow({ email, isVerified: true }, "passwordReset", otp);

  // the otp proved the user owns the email, so a lockout (maybe caused by someone else) ends here.
  // changing the password also signs out every existing session (passwordChangedAt)
  user.password = password;
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();

  sendResponse(res, 200, { message: "password reset, please sign in" });
});

// ====================== SIGN OUT =============================
exports.signOut = (req, res) => {
  clearAuthCookie(res);
  sendResponse(res, 200, { message: "signed out" });
};

// ====================== SIGN UP / SIGN IN WITH GOOGLE =============================
exports.signInWithGoogle = asyncHandler(async (req, res) => {
  const { sub: googleId, email, email_verified, name } = req.user;

  if (!email || !email_verified) {
    return res.redirect(`${FRONTEND_URL}/signin?error=google_email_not_verified`);
  }

  let user = await User.findOne({ googleId });

  if (!user) {
    user = await User.findOne({ email: email.toLowerCase() });

    if (user) {
      // google proved the email belongs to this person, so link the account
      if (!user.isVerified) {
        // a password set before verification may belong to someone else, drop it
        user.password = undefined;
        user.markEmailVerified();
      }
      user.googleId = googleId;
      await user.save({ validateBeforeSave: false });
    } else {
      user = await User.create({
        name: nameFromGoogle(name, email),
        email,
        googleId,
        isVerified: true,
      });
    }
  }

  setAuthCookie(res, user);
  res.redirect(`${FRONTEND_URL}/profile/?google_user=true`);
});
