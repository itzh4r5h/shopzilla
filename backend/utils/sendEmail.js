const { Resend } = require("resend");
const { CustomError } = require("../middlewares/error");

const resend = new Resend(process.env.RESEND_API_KEY);

// EMAIL_FROM must be an address on a domain verified in resend, e.g. "ShopZilla <no-reply@yourdomain.com>"
// resend's test sender only delivers to the email of the resend account owner
const FROM = process.env.EMAIL_FROM || "ShopZilla <onboarding@resend.dev>";

// sends an email, throws CustomError if resend fails
const sendEmail = async ({ to, subject, html }) => {
  const { error } = await resend.emails.send({ from: FROM, to, subject, html });

  if (error) {
    console.error("[sendEmail]", error);
    throw new CustomError("failed to send email, please try again", 500);
  }
};

module.exports = { sendEmail };
