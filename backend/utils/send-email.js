const { Resend } = require("resend");
const { CustomError } = require("../middlewares/error-middleware");

const resend = new Resend(process.env.RESEND_API_KEY);

// verified sending domain in resend
const EMAIL_DOMAIN = "shopzilla.itzh4r5h.com";

// sends an email from "<from>@shopzilla.itzh4r5h.com", throws CustomError if resend fails
const sendEmail = async ({ from = "no-reply", to, subject, html }) => {
  const { error } = await resend.emails.send({
    from: `ShopZilla <${from}@${EMAIL_DOMAIN}>`,
    to,
    subject,
    html,
  });

  if (error) {
    console.error("[sendEmail]", error);
    throw new CustomError("failed to send email, please try again", 500);
  }
};

// emails that only notify: a failed one is logged, it never fails the request
const sendNotifications = async (emails) => {
  const results = await Promise.allSettled(emails.map((email) => sendEmail(email)));
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) => console.error("[sendNotifications] email failed:", result.reason?.message));
};

module.exports = { sendEmail, sendNotifications };
