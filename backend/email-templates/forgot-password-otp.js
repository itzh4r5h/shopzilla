const { escapeHtml, otpEmail } = require("./layout");

const forgotPasswordOtp = ({ name, otp, expiresInMins, maxAttempts }) =>
  otpEmail({
    title: "Reset your ShopZilla password",
    heading: "Reset your password.",
    intro: `Hi ${escapeHtml(name)}, enter this code on ShopZilla to set a new password.`,
    otp,
    expiresInMins,
    maxAttempts,
    notice: "Do not share this code. If you did not ask for a new password, ignore this email. Your password stays the same.",
  });

module.exports = { forgotPasswordOtp };
