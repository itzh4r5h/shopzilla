const mongoose = require("mongoose");

// one payment per checkout; it pays for every order of that checkout (one order per seller).
// amount is in the smallest currency unit (paise), as razorpay uses it

const PAYMENT_STATUSES = [
  "pending", // waiting for the buyer to pay, stock is reserved until expiresAt
  "completed", // paid, orders confirmed
  "expired", // not paid in time, stock released
  "cancelled", // buyer cancelled before paying, stock released
  "refunded", // paid after the stock was released and the items were gone, money sent back
  "refund_failed", // as above, but the refund call failed: an admin must refund it by hand
];

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    orders: [{ type: mongoose.Schema.Types.ObjectId, ref: "Order" }],

    razorpayOrderId: { type: String, required: true, unique: true },
    razorpayPaymentId: String,
    razorpaySignature: String,

    amount: { type: Number, required: true },
    currency: { type: String, required: true, default: "INR" },

    status: { type: String, enum: PAYMENT_STATUSES, default: "pending" },
    // checked out from the cart: the bought items leave the cart once paid
    fromCart: { type: Boolean, default: false },
    expiresAt: Date,
    paidAt: Date,
  },
  { timestamps: true }
);

paymentSchema.index({ status: 1, expiresAt: 1 });
paymentSchema.index({ user: 1, createdAt: -1 });

const Payment = mongoose.model("Payment", paymentSchema);

module.exports = { Payment, PAYMENT_STATUSES };
