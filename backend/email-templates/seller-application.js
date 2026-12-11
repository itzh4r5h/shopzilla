const { escapeHtml, paragraph, layout } = require("./layout");

const detail = (label, value) => `<strong>${label}:</strong> ${escapeHtml(value)}`;

// sent to every admin when someone applies to become a seller
const sellerApplicationReceived = ({ shopName, applicantName, applicantEmail, city, state }) =>
  layout({
    title: "New seller application",
    heading: "New seller application 🏪",
    content: [
      paragraph(`${escapeHtml(applicantName)} wants to sell on ShopZilla. Review the application in the admin panel.`),
      paragraph(
        [detail("Shop", shopName), detail("Applicant", `${applicantName} (${applicantEmail})`), detail("Location", `${city}, ${state}`)].join("<br>"),
        { color: "#1f1a2e" }
      ),
    ].join(""),
  });

// sent to the applicant when an admin approves or rejects the application
const sellerApplicationDecision = ({ name, shopName, approved, reason }) =>
  layout({
    title: approved ? "Your ShopZilla shop is approved" : "Your seller application was not approved",
    heading: approved ? "You're now a ShopZilla seller 🎉" : "Seller application update",
    content: approved
      ? paragraph(
          `Hey ${escapeHtml(name)}, your shop <strong>${escapeHtml(shopName)}</strong> is approved. You can start adding your products now.`
        )
      : [
          paragraph(`Hey ${escapeHtml(name)}, your application for <strong>${escapeHtml(shopName)}</strong> was not approved.`),
          paragraph(detail("Reason", reason), { color: "#1f1a2e" }),
          paragraph("You can fix the details and apply again."),
        ].join(""),
  });

module.exports = { sellerApplicationReceived, sellerApplicationDecision };
