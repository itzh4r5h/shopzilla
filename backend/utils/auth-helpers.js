// shared by the auth and profile controllers: cooldowns, sending token/otp emails, checking otps
const { User, AUTH_LIMITS } = require("../models/user-model");
const { CustomError } = require("../middlewares/error-middleware");
const { sendEmail } = require("./send-email");
const { sendResponse } = require("./response");

const OTP_ERRORS = {
  not_requested: "otp is invalid or used up, request a new one",
  expired: "otp has expired, request a new one",
  too_many_attempts: "too many wrong attempts, request a new otp",
};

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

// saves the user (holding the new token/otp hash), then sends the email (to user.email
// unless email.to is given). if sending fails it is undone: a new signup is deleted
// (so signing up again works), otherwise the token/otp and its cooldown are removed
// so the user can retry at once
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

// counts the attempt (atomic, see User.claimOtpAttempt) and checks the otp.
// throws 400 with the reason; on success returns { user, result } with the otp
// already cleared on the user, the caller applies its change and saves
const verifyOtpOrThrow = async (filter, purpose, otp) => {
  const user = await User.claimOtpAttempt(filter, purpose);

  if (!user) {
    throw new CustomError(OTP_ERRORS.not_requested, 400);
  }

  const result = user.verifyOtp(purpose, otp);

  if (!result.valid) {
    await user.save({ validateBeforeSave: false }); // removes an expired / used up otp
    const message =
      result.reason === "invalid"
        ? `invalid otp, ${result.attemptsLeft} attempt${result.attemptsLeft === 1 ? "" : "s"} left`
        : OTP_ERRORS[result.reason];
    throw new CustomError(message, 400);
  }

  return { user, result };
};

const emailSentResponse = (res, statusCode, message, email) =>
  sendResponse(res, statusCode, {
    message,
    data: { email, retryAfter: AUTH_LIMITS.RESEND_COOLDOWN_SECS },
  });

module.exports = {
  tooManyRequests,
  claimResendOrThrow,
  saveAndSendEmail,
  verifyOtpOrThrow,
  emailSentResponse,
};
