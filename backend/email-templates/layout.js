// shared layout and building blocks for every email, so each template only writes its content.
// look: the frontend's "Candy Counter" design (cream paper, cocoa ink, yellow action, 2px outline
// with a hard drop). email clients need inline styles and tables, and most ignore web fonts

// fixed production url, not FRONTEND_URL: email apps can't load images from localhost.
// a png, because gmail drops svg images
const LOGO_URL = "https://shopzilla.itzh4r5h.com/brand/shopzilla-logo.png";

const COLORS = {
  page: "#f9efdd", // cream
  card: "#fffbf3",
  ink: "#2e1910", // cocoa: headings, outlines, the drop
  text: "#472f24", // body
  muted: "#71574a", // only on cream or the card, never on a coloured fill
  rule: "#e0d0ba",
  band: "#f2e3c9",
  yellow: "#fece34", // the one action
  pinkSoft: "#fbcae5",
  link: "#2456d3", // cobalt, links only
};

// real statuses only (seller application approved / rejected)
const STATUS = {
  success: { color: "#09672e", background: "#ccf4d3" },
  danger: { color: "#b00c15", background: "#ffddd8" },
};

const HEADING_FONT = `Chubbo, 'Arial Rounded MT Bold', 'Trebuchet MS', Arial, sans-serif`;
const BODY_FONT = `'General Sans', 'Segoe UI', Roboto, Helvetica, Arial, sans-serif`;

// the 2px outline plus a 4px drop straight down, as a thicker bottom border (works in gmail)
const OUTLINE = `border: 2px solid ${COLORS.ink}; border-bottom: 6px solid ${COLORS.ink};`;

// escape user provided values (like the name) before putting them in html
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

const paragraph = (text, { size = 16, color = COLORS.text, weight = 400, margin = "0 0 20px" } = {}) => `
  <p style="margin: ${margin}; color: ${color}; font-family: ${BODY_FONT}; font-size: ${size}px; font-weight: ${weight}; line-height: 1.5;">
    ${text}
  </p>`;

// small print under a button or code
const note = (text, margin = "16px 0 0") => paragraph(text, { size: 15, color: COLORS.muted, weight: 600, margin });

const link = (url, label) =>
  `<a href="${url}" target="_blank" style="color: ${COLORS.link}; text-decoration: underline;">${label}</a>`;

// yellow pill with the cocoa outline and drop
const button = (url, label) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 8px 0 0;">
    <tr>
      <td bgcolor="${COLORS.yellow}" style="background-color: ${COLORS.yellow}; ${OUTLINE} border-radius: 999px;">
        <a href="${url}" target="_blank" style="display: inline-block; padding: 14px 32px; color: ${COLORS.ink}; font-family: ${BODY_FONT}; font-size: 18px; font-weight: 700; line-height: 1.2; text-decoration: none;">${label}</a>
      </td>
    </tr>
  </table>`;

// the code stays real text so it can be copied; no drop, it sits inside the card
const otpBox = (otp) => `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 4px 0 0;">
    <tr>
      <td bgcolor="${COLORS.pinkSoft}" style="padding: 14px 28px; background-color: ${COLORS.pinkSoft}; border: 2px solid ${COLORS.ink}; border-radius: 14px;">
        <span style="color: ${COLORS.ink}; font-family: ${BODY_FONT}; font-size: 32px; font-weight: 700; letter-spacing: 6px; font-variant-numeric: tabular-nums;">${otp}</span>
      </td>
    </tr>
  </table>`;

const securityNotice = (text) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 24px 0 0;">
    <tr>
      <td bgcolor="${COLORS.band}" style="padding: 16px 18px; background-color: ${COLORS.band}; border-radius: 14px; color: ${COLORS.text}; font-family: ${BODY_FONT}; font-size: 15px; line-height: 1.5;">
        ${text}
      </td>
    </tr>
  </table>`;

// a status pill: "success" or "danger"
const statusTag = (label, status) => {
  const { color, background } = STATUS[status];
  return `
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 16px;">
    <tr>
      <td bgcolor="${background}" style="padding: 6px 14px; background-color: ${background}; border: 2px solid ${color}; border-radius: 999px; color: ${color}; font-family: ${BODY_FONT}; font-size: 15px; font-weight: 700;">
        ${label}
      </td>
    </tr>
  </table>`;
};

// label: value rows on the band (the seller application details)
const details = (rows) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px;">
    <tr>
      <td bgcolor="${COLORS.band}" style="padding: 16px 18px; background-color: ${COLORS.band}; border-radius: 14px; color: ${COLORS.text}; font-family: ${BODY_FONT}; font-size: 16px; line-height: 1.6;">
        ${rows.map(([label, value]) => `<strong style="color: ${COLORS.ink};">${label}:</strong> ${escapeHtml(value)}`).join("<br>")}
      </td>
    </tr>
  </table>`;

const DEFAULT_FOOTER =
  "You got this email because someone used this address on ShopZilla. If it was not you, you can ignore this email.";

// the common page: logo on the cream page, the outlined card with the heading, a muted footer
const layout = ({ title, heading, content, footer = DEFAULT_FOOTER }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${title}</title>
  <link href="https://api.fontshare.com/v2/css?f[]=chubbo@700&f[]=general-sans@400,600,700&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; background-color: ${COLORS.page};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}" style="background-color: ${COLORS.page};">
    <tr>
      <td align="center" style="padding: 32px 12px 40px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 560px;">

          <tr>
            <td align="center" style="padding: 0 0 24px;">
              <img src="${LOGO_URL}" alt="ShopZilla" width="200" height="56"
                style="display: block; width: 200px; height: 56px; border: 0;" />
            </td>
          </tr>

          <tr>
            <td bgcolor="${COLORS.card}" style="padding: 32px 28px; background-color: ${COLORS.card}; ${OUTLINE} border-radius: 20px;">
              <h1 style="margin: 0 0 16px; color: ${COLORS.ink}; font-family: ${HEADING_FONT}; font-size: 28px; font-weight: 700; line-height: 1.2;">
                ${heading}
              </h1>
              ${content}
            </td>
          </tr>

          <tr>
            <td style="padding: 24px 8px 0;">
              <p style="margin: 0; color: ${COLORS.muted}; font-family: ${BODY_FONT}; font-size: 15px; font-weight: 600; line-height: 1.5; text-align: center;">
                ${footer}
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
const otpEmail = ({ title, heading, intro, otp, expiresInMins, maxAttempts, notice }) =>
  layout({
    title,
    heading,
    content: [
      paragraph(intro),
      otpBox(otp),
      note(`The code works for ${expiresInMins} minutes. After ${maxAttempts} wrong tries it stops working.`),
      securityNotice(notice),
    ].join(""),
  });

module.exports = { escapeHtml, paragraph, note, link, button, securityNotice, statusTag, details, layout, otpEmail };
