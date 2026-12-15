const { escapeHtml, otpEmail } = require("./layout");

// sent to the NEW address, receiving it proves the user owns that inbox
const emailChangeOtp = ({ name, otp, expiresInMins, maxAttempts }) =>
  otpEmail({
    title: "Confirm your new ShopZilla email",
    heading: "Confirm your new email.",
    intro: `Hi ${escapeHtml(name)}, enter this code on ShopZilla to make this address the email of your account.`,
    otp,
    expiresInMins,
    maxAttempts,
    notice: "Do not share this code. If you did not ask to change your ShopZilla email, ignore this email. Nothing changes.",
  });

module.exports = { emailChangeOtp };
