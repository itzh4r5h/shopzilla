const crypto = require("crypto");
const Razorpay = require("razorpay");

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// razorpay signs "<order id>|<payment id>" with the key secret; compared in constant time
const isValidSignature = ({ orderId, paymentId, signature }) => {
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const given = Buffer.from(String(signature ?? ""), "hex");
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

module.exports = { razorpay, isValidSignature };
