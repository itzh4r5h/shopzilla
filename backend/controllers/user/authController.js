const { User, AUTH_LIMITS } = require("../../models/user");
const { CustomError } = require("../../middlewares/error");
const catchAsyncErrors = require("../../middlewares/catchAsyncErrors");
const { sendToken, setAuthCookie, clearAuthCookie } = require("../../utils/sendToken");
const { sendResponse } = require("../../utils/response");
const { sendEmail } = require("../../utils/sendEmail");
const { validate } = require("../../validators/auth-validator");
const { emailVerification } = require("../../email-templates/email-verification");
const { forgotPasswordOtp } = require("../../email-templates/forgot-password-otp");

// same answer whether the account exists or not, so emails can't be checked one by one
const GENERIC_EMAIL_SENT = "if an account exists for this email, we have sent an email to it";

const OTP_ERRORS = {
  not_requested: "request an otp first",
  expired: "otp has expired, request a new one",
  too_many_attempts: "too many wrong attempts, request a new otp",
  invalid: "invalid otp",
};

// =========================== HELPERS ====================================

// throws 429 while the resend cooldown of this purpose is running
const ensureCanResend = (user, purpose) => {
  const wait = user.getResendWaitSeconds(purpose);
  if (wait > 0) {
    throw new CustomError(`please wait ${wait} seconds before requesting another email`, 429);
  }
};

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
exports.signUpUser = catchAsyncErrors(async (req, res) => {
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
exports.verifyEmail = catchAsyncErrors(async (req, res) => {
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
exports.resendVerificationEmail = catchAsyncErrors(async (req, res) => {
  const { email } = validate("email", req.body);

  const user = await User.findOne({ email, isVerified: false });

  if (user) {
    ensureCanResend(user, "emailVerification");
    await sendVerificationEmail(user);
  }

  emailSentResponse(res, 200, GENERIC_EMAIL_SENT, email);
});

// ====================== SIGN IN =============================
exports.signInUser = catchAsyncErrors(async (req, res) => {
  const { email, password } = validate("signin", req.body);

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    throw new CustomError("invalid credentials", 401);
  }

  if (user.isLocked()) {
    throw new CustomError(
      `too many failed attempts, try again in ${Math.ceil(user.getLockWaitSeconds() / 60)} minutes`,
      429
    );
  }

  if (!user.password) {
    throw new CustomError("this account uses google, please sign in with google", 400);
  }

  if (!(await user.comparePassword(password))) {
    user.registerFailedLogin();
    await user.save({ validateBeforeSave: false });

    if (user.isLocked()) {
      throw new CustomError("too many failed attempts, account locked for 15 minutes", 429);
    }
    throw new CustomError("invalid credentials", 401);
  }

  // checked after the password, so only the owner learns the account is unverified
  if (!user.isVerified) {
    throw new CustomError("email not verified, check your email or request a new verification link", 403);
  }

  if (user.failedLoginAttempts || user.lockUntil) {
    user.resetLoginAttempts();
    await user.save({ validateBeforeSave: false });
  }

  sendToken(res, user, 200, "signed in");
});

// ====================== FORGOT PASSWORD (sends otp) =============================
exports.forgotPassword = catchAsyncErrors(async (req, res) => {
  const { email } = validate("email", req.body);

  // only verified accounts can reset; google-only accounts get one too, so they can create a password
  const user = await User.findOne({ email, isVerified: true });

  if (user) {
    ensureCanResend(user, "passwordReset");
    await sendPasswordResetOtp(user);
  }

  emailSentResponse(res, 200, GENERIC_EMAIL_SENT, email);
});

// ====================== RESET PASSWORD (with otp) =============================
exports.resetPassword = catchAsyncErrors(async (req, res) => {
  const { email, otp, password } = validate("resetPassword", req.body);

  const user = await User.findOne({ email, isVerified: true }).select("+passwordReset.otpHash");

  if (!user) {
    throw new CustomError(OTP_ERRORS.invalid, 400);
  }

  const result = user.verifyOtp("passwordReset", otp);

  if (!result.valid) {
    await user.save({ validateBeforeSave: false }); // keeps the attempt count / cleared otp
    throw new CustomError(OTP_ERRORS[result.reason], 400);
  }

  user.password = password;
  user.resetLoginAttempts();
  await user.save();

  sendResponse(res, 200, { message: "password reset, please sign in" });
});

// ====================== SIGN OUT =============================
exports.signOut = (req, res) => {
  clearAuthCookie(res);
  sendResponse(res, 200, { message: "signed out" });
};

// ====================== SIGN UP / SIGN IN WITH GOOGLE =============================
exports.signInWithGoogle = catchAsyncErrors(async (req, res) => {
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
