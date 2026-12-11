const { escapeHtml, otpEmail } = require("./layout");

const forgotPasswordOtp = ({ name, otp, expiresInMins }) =>
  otpEmail({
    title: "Reset your ShopZilla password",
    heading: "Reset your password 🔐",
    intro: `Hey ${escapeHtml(name)}, we got a request to reset your ShopZilla password. Use the code below to set a new one.`,
    otp,
    expiresInMins,
    notice:
      "Never share this code with anyone. If you didn't request a password reset, you can safely ignore this email, your password won't change.",
  });

module.exports = { forgotPasswordOtp };
