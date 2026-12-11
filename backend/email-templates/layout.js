// shared layout and building blocks for every email, so each template only writes its content

const LOGO_URL =
  "https://ik.imagekit.io/hczmohsn7/shopzilla/logo/shopzillaLogo.webp?updatedAt=1755097013413";

const COLORS = {
  background: "#f4f1fb",
  card: "#ffffff",
  border: "#e4dcf5",
  text: "#1f1a2e",
  muted: "#6b6480",
  primary: "#784af4",
  soft: "#f6f2ff",
};

// escape user provided values (like the name) before putting them in html
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const paragraph = (text, { size = 15, color = COLORS.muted, margin = "0 0 24px" } = {}) => `
  <p style="margin: ${margin}; color: ${color}; font-size: ${size}px; line-height: 1.7; text-align: center;">
    ${text}
  </p>`;

const button = (url, label) => `
  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center" bgcolor="${COLORS.primary}" style="background-color: ${COLORS.primary}; border-radius: 10px;">
        <a href="${url}" target="_blank" style="display: inline-block; padding: 14px 30px; color: #ffffff; font-size: 16px; font-weight: bold; text-decoration: none; border-radius: 10px;">
          ${label}
        </a>
      </td>
    </tr>
  </table>`;

const otpBox = (otp) => `
  <table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center" bgcolor="${COLORS.soft}" style="padding: 16px 30px; background-color: ${COLORS.soft}; border: 1px solid ${COLORS.primary}; border-radius: 12px;">
        <span style="color: ${COLORS.text}; font-size: 32px; font-weight: bold; letter-spacing: 10px; font-family: 'Courier New', Courier, monospace;">${otp}</span>
      </td>
    </tr>
  </table>`;

const expiryNote = (text) =>
  paragraph(`This ${text}`, { size: 12, margin: "18px 0 0" });

const securityNotice = (text) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 28px;">
    <tr>
      <td bgcolor="${COLORS.soft}" style="padding: 14px; background-color: ${COLORS.soft}; border: 1px solid ${COLORS.border}; border-radius: 8px; color: ${COLORS.muted}; font-size: 12px; line-height: 1.7;">
        <strong style="color: ${COLORS.text};">Security notice:</strong> ${text}
      </td>
    </tr>
  </table>`;

// wraps the content in the common page: logo, card, heading and footer
const layout = ({ title, heading, content }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin: 0; padding: 0; background-color: ${COLORS.background}; font-family: Arial, Helvetica, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.background}">
    <tr>
      <td align="center" style="padding: 32px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
          style="max-width: 560px; background-color: ${COLORS.card}; border: 1px solid ${COLORS.border}; border-radius: 16px; overflow: hidden;">

          <tr>
            <td align="center" style="padding: 32px 20px 16px;">
              <img src="${LOGO_URL}" alt="ShopZilla" width="200"
                style="display: block; width: 100%; max-width: 200px; height: auto; border: 0;" />
            </td>
          </tr>

          <tr>
            <td style="padding: 8px 30px 32px;">
              <h1 style="margin: 0 0 14px; color: ${COLORS.text}; font-size: 24px; line-height: 1.3; text-align: center;">
                ${heading}
              </h1>
              ${content}
            </td>
          </tr>

          <tr>
            <td align="center" style="padding: 20px; border-top: 1px solid ${COLORS.border};">
              <p style="margin: 0; color: ${COLORS.muted}; font-size: 11px;">
                © ${new Date().getFullYear()} ShopZilla. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

// shared template for every otp email, only the wording changes
const otpEmail = ({ title, heading, intro, otp, expiresInMins, notice }) =>
  layout({
    title,
    heading,
    content: [
      paragraph(intro),
      otpBox(otp),
      expiryNote(`code expires in <strong>${expiresInMins} minutes</strong>.`),
      securityNotice(notice),
    ].join(""),
  });

module.exports = { escapeHtml, paragraph, button, expiryNote, securityNotice, layout, otpEmail };
