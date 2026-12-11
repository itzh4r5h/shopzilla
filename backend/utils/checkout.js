// reserved stock of unpaid checkouts: released when the buyer cancels or the time runs out
const { Order } = require("../models/order-model");
const { Payment } = require("../models/payment-model");
const { Variant } = require("../models/product/variant-model");

const MINUTE = 60 * 1000;
const CHECKOUT_TTL = 30 * MINUTE; // how long stock stays reserved for an unpaid checkout
const EXPIRY_CHECK_INTERVAL = 1 * MINUTE;

// puts back the stock of a checkout's pending orders and cancels them
const releaseOrders = async (paymentId, reason) => {
  const orders = await Order.find({ payment: paymentId, status: "pending" }).select("items.variant items.quantity").lean();

  for (const order of orders) {
    for (const item of order.items) {
      await Variant.releaseStock(item.variant, item.quantity);
    }
  }

  await Order.updateMany(
    { payment: paymentId, status: "pending" },
    { $set: { status: "cancelled", cancelReason: reason }, $push: { statusHistory: { status: "cancelled", at: new Date() } } }
  );
};

// moves a pending checkout to "expired" or "cancelled" and releases its stock.
// the status change is the claim: only one caller ever releases a checkout. null if it wasn't pending
const releaseCheckout = async (filter, status, reason) => {
  const payment = await Payment.findOneAndUpdate(
    { ...filter, status: "pending" },
    { $set: { status }, $unset: { expiresAt: 1 } },
    { new: true }
  );
  if (payment) {
    await releaseOrders(payment._id, reason);
  }
  return payment;
};

// releases every checkout whose reservation has run out
const expireCheckouts = async () => {
  const now = new Date();
  const due = await Payment.find({ status: "pending", expiresAt: { $lte: now } }).select("_id").limit(100).lean();

  for (const { _id } of due) {
    await releaseCheckout({ _id, expiresAt: { $lte: now } }, "expired", "payment not completed in time");
  }
  return due.length;
};

// runs the expiry every minute; returns a function that stops it (used on shutdown)
const startCheckoutExpiry = () => {
  const run = () => expireCheckouts().catch((err) => console.error("[checkout] expiry failed:", err.message));
  const timer = setInterval(run, EXPIRY_CHECK_INTERVAL);
  timer.unref();
  run();
  return () => clearInterval(timer);
};

module.exports = { CHECKOUT_TTL, releaseCheckout, expireCheckouts, startCheckoutExpiry };
