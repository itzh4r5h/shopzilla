const { escapeHtml, paragraph, button, expiryNote, securityNotice, layout } = require("./layout");

const emailVerification = ({ name, verificationUrl, resendUrl, expiresInHours }) =>
  layout({
    title: "Verify your ShopZilla account",
    heading: "Welcome to ShopZilla! 👋",
    content: [
      paragraph(
        `Hey ${escapeHtml(name)}, thanks for signing up. Confirm your email address to activate your account and start shopping.`
      ),
      button(verificationUrl, "&#10003;&nbsp; Verify Email Address"),
      expiryNote(`link expires in <strong>${expiresInHours} hours</strong>.`),
      paragraph(
        `Link expired? <a href="${resendUrl}" target="_blank" style="color: #784af4; font-weight: bold;">Request a new verification email</a>`,
        { size: 13, margin: "24px 0 0" }
      ),
      securityNotice(
        "If you didn't create a ShopZilla account, you can safely ignore this email. The account won't be activated until the email is verified."
      ),
    ].join(""),
  });

module.exports = { emailVerification };
