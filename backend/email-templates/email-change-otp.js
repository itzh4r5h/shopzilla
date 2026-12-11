const { escapeHtml, otpEmail } = require("./layout");

// sent to the NEW address, receiving it proves the user owns that inbox
const emailChangeOtp = ({ name, otp, expiresInMins }) =>
  otpEmail({
    title: "Confirm your new ShopZilla email",
    heading: "Confirm your new email ✉️",
    intro: `Hey ${escapeHtml(name)}, use the code below to make this address the email of your ShopZilla account.`,
    otp,
    expiresInMins,
    notice:
      "Never share this code with anyone. If you didn't ask to change your ShopZilla email, ignore this email and nothing will change.",
  });

module.exports = { emailChangeOtp };
