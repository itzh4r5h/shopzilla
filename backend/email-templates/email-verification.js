const { escapeHtml, paragraph, note, link, button, securityNotice, layout } = require("./layout");

const emailVerification = ({ name, verificationUrl, resendUrl, expiresInHours, deleteAfterDays }) =>
  layout({
    title: "Verify your ShopZilla email",
    heading: "Verify your email.",
    content: [
      paragraph(`Hi ${escapeHtml(name)}, thanks for signing up to ShopZilla.`),
      paragraph("Open the link below to verify your email. Then set the password for your account."),
      button(verificationUrl, "Verify your email"),
      note(`The link works for ${expiresInHours} hours. ${link(resendUrl, "Get a new link")} if it stops working.`),
      securityNotice(
        `If you did not sign up, ignore this email. We delete an account that is not verified after ${deleteAfterDays} days.`
      ),
    ].join(""),
  });

module.exports = { emailVerification };
