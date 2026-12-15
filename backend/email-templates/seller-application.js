const { escapeHtml, paragraph, statusTag, details, layout } = require("./layout");

// sent to every admin when someone applies to become a seller
const sellerApplicationReceived = ({ shopName, applicantName, applicantEmail, city, state }) =>
  layout({
    title: "New seller application",
    heading: "New seller application.",
    content: [
      paragraph(`${escapeHtml(applicantName)} wants to sell on ShopZilla.`),
      details([
        ["Shop", shopName],
        ["Applicant", `${applicantName} (${applicantEmail})`],
        ["Location", `${city}, ${state}`],
      ]),
      paragraph("Review the application in the admin panel.", { margin: "0" }),
    ].join(""),
    footer: "You got this email because you are an admin on ShopZilla.",
  });

// sent to the applicant when an admin approves or rejects the application
const sellerApplicationDecision = ({ name, shopName, approved, reason }) =>
  layout({
    title: approved ? "Your ShopZilla shop is approved" : "Your seller application was not approved",
    heading: approved ? "Your shop is approved." : "Your application was not approved.",
    content: approved
      ? [
          statusTag("Approved", "success"),
          paragraph(`Hi ${escapeHtml(name)}, your shop <strong>${escapeHtml(shopName)}</strong> is approved.`),
          paragraph("You can add your products now.", { margin: "0" }),
        ].join("")
      : [
          statusTag("Not approved", "danger"),
          paragraph(`Hi ${escapeHtml(name)}, your application for <strong>${escapeHtml(shopName)}</strong> was not approved.`),
          details([["Reason", reason]]),
          paragraph("Correct the details and apply again.", { margin: "0" }),
        ].join(""),
    footer: "You got this email because you applied to sell on ShopZilla.",
  });

module.exports = { sellerApplicationReceived, sellerApplicationDecision };
