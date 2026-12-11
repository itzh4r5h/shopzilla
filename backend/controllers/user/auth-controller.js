const { User, AUTH_LIMITS } = require("../../models/user-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendToken, setAuthCookie, clearAuthCookie } = require("../../utils/send-token");
const { sendResponse } = require("../../utils/response");
const { sendEmail } = require("../../utils/send-email");
const { validate } = require("../../validators/auth-validator");
const { emailVerification } = require("../../email-templates/email-verification");
const { forgotPasswordOtp } = require("../../email-templates/forgot-password-otp");

// same answer whether the account exists or not, so emails can't be checked one by one
const GENERIC_EMAIL_SENT = "if an account exists for this email, we have sent an email to it";

const OTP_ERRORS = {
  not_requested: "otp is invalid or used up, request a new one",
  expired: "otp has expired, request a new one",
  too_many_attempts: "too many wrong attempts, request a new otp",
  invalid: "invalid otp",
};

// =========================== HELPERS ====================================

// 429 with the seconds/minutes left, also sets the Retry-After header
const tooManyRequests = (res, waitSecs, message) => {
  const secs = Math.max(1, waitSecs);
  res.set("Retry-After", String(secs));
  return new CustomError(message(secs), 429);
};

// starts the resend cooldown for the user matching filter (atomic, see User.claimResend).
// returns the user, null if no user matches, throws 429 while the cooldown is running
const claimResendOrThrow = async (res, filter, purpose) => {
  const user = await User.claimResend(filter, purpose);
  if (user) return user;

  const existing = await User.findOne(filter);
  if (!existing) return null;

  throw tooManyRequests(
    res,
    existing.getResendWaitSeconds(purpose),
    (secs) => `please wait ${secs} seconds before requesting another email`
  );
};

const accountLocked = (res, lockUntil) =>
  tooManyRequests(
    res,
    Math.ceil((lockUntil.getTime() - Date.now()) / 1000),
    (secs) => `too many failed attempts, try again in ${Math.ceil(secs / 60)} minutes`
  );

// saves the user (holding the new token/otp hash), then sends the email.
// if sending fails it is undone: a new signup is deleted (so signing up again works),
// otherwise the token/otp and its cooldown are removed so the user can retry at once
const saveAndSendEmail = async (user, purpose, email) => {
  const isNewUser = user.isNew;
  await user.save();
  try {
    await sendEmail({ to: user.email, ...email });
  } catch (err) {
    if (isNewUser) {
      await user.deleteOne();
    } else {
      user[purpose] = undefined;
      await user.save({ validateBeforeSave: false });
    }
    throw err;
  }
};

const sendVerificationEmail = (user) => {
  const token = user.createEmailVerificationToken();
  const frontend = process.env.FRONTEND_URL;

  return saveAndSendEmail(user, "emailVerification", {
    subject: "Verify your ShopZilla account",
    html: emailVerification({
      name: user.name,
      verificationUrl: `${frontend}/verify-email?token=${token}`,
      resendUrl: `${frontend}/verify-email/resend`,
      expiresInHours: AUTH_LIMITS.EMAIL_VERIFICATION_EXPIRY_HOURS,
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
    }),
  });
};

const emailSentResponse = (res, statusCode, message, email) =>
  sendResponse(res, statusCode, {
    message,
    data: { email, retryAfter: AUTH_LIMITS.RESEND_COOLDOWN_SECS },
  });

// google names can be short or long, the model wants 3 to 50 characters
const nameFromGoogle = (name, email) => {
  const trimmed = (name || "").trim();
  return (trimmed.length >= 3 ? trimmed : email.split("@")[0]).slice(0, 50);
};

// ====================== SIGN UP (no login, sends verification link) =============================
exports.signUpUser = asyncHandler(async (req, res) => {
  const { name, email, password } = validate("signup", req.body);

  const existing = await User.findOne({ email });

  if (existing?.isVerified) {
    throw new CustomError("account already exists, please sign in", 409);
  }

  // unverified account: don't overwrite its password (someone else could set it before the owner verifies)
  if (existing) {
    throw new CustomError(
      "account already exists but is not verified, check your email or request a new verification link",
      409
    );
  }

  const user = new User({ name, email, password });
  await sendVerificationEmail(user);

  emailSentResponse(res, 201, "account created, verification link sent to your email", email);
});

// ====================== VERIFY EMAIL (logs the user in) =============================
exports.verifyEmail = asyncHandler(async (req, res) => {
  const { token } = validate("verifyEmail", req.body);

  const user = await User.findByEmailVerificationToken(token).select("+password");

  if (!user) {
    throw new CustomError("verification link is invalid or expired", 400);
  }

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

  // checked after the password, so only the owner learns the account is unverified
  if (!user.isVerified) {
    throw new CustomError("email not verified, check your email or request a new verification link", 403);
  }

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

  // counts the attempt before the otp is checked (atomic), null = no otp or no attempts left
  const user = await User.claimOtpAttempt({ email, isVerified: true }, "passwordReset");

  if (!user) {
    throw new CustomError(OTP_ERRORS.not_requested, 400);
  }

  const result = user.verifyOtp("passwordReset", otp);

  if (!result.valid) {
    await user.save({ validateBeforeSave: false }); // removes an expired / used up otp
    const message = OTP_ERRORS[result.reason];
    throw new CustomError(
      result.reason === "invalid" ? `${message}, ${result.attemptsLeft} attempts left` : message,
      400
    );
  }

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
  const frontend = process.env.FRONTEND_URL;

  if (!email || !email_verified) {
    return res.redirect(`${frontend}/signin?error=google_email_not_verified`);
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
  res.redirect(`${frontend}/profile/?google_user=true`);
});
