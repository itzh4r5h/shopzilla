const { Order } = require("../../models/order-model");
const { Payment } = require("../../models/payment-model");
const { Cart } = require("../../models/cart-model");
const { Variant } = require("../../models/product/variant-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { razorpay, isValidSignature } = require("../../utils/razorpay");
const { releaseCheckout } = require("../../utils/checkout");
const { validate } = require("../../validators/order-validator");

// =========================== HELPERS ====================================

// marks the checkout's orders as paid and takes the bought items out of the cart
const confirmOrders = async (payment, fromStatus) => {
  await Order.updateMany(
    { payment: payment._id, status: fromStatus },
    {
      $set: { status: "confirmed", isPaid: true },
      $unset: { cancelReason: 1 },
      $push: { statusHistory: { status: "confirmed", at: new Date() } },
    }
  );

  if (payment.fromCart) {
    const variants = await Order.distinct("items.variant", { payment: payment._id });
    await Cart.updateOne({ user: payment.user }, { $pull: { items: { variant: { $in: variants } } }, $inc: { __v: 1 } });
  }
};

// the payment arrived after the reservation was released (expired or cancelled):
// takes the stock again; if any item is gone, puts back what was taken and returns false
const retakeStock = async (payment) => {
  const orders = await Order.find({ payment: payment._id }).select("items.variant items.quantity").lean();
  const lines = orders.flatMap((order) => order.items);
  const taken = [];

  for (const line of lines) {
    if (!(await Variant.takeStock(line.variant, line.quantity))) {
      await Promise.all(taken.map((item) => Variant.releaseStock(item.variant, item.quantity)));
      return false;
    }
    taken.push(line);
  }
  return true;
};

// full refund through razorpay; if the call fails an admin has to refund it from the dashboard
const refund = async (payment) => {
  try {
    await razorpay.payments.refund(payment.razorpayPaymentId, { amount: payment.amount });
    payment.status = "refunded";
  } catch (err) {
    console.error("[payment] refund failed:", payment.razorpayOrderId, err?.error?.description ?? err?.message);
    payment.status = "refund_failed";
  }
  await payment.save();
};

const paidResponse = (res, payment) =>
  sendResponse(res, 200, { message: "payment successful, your order is confirmed", data: { orders: payment.orders } });

// =============================== VERIFY PAYMENT =========================
// called by the frontend with what razorpay checkout returned
exports.verifyPayment = asyncHandler(async (req, res) => {
  const {
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = validate("verifyPayment", req.body);

  const payment = await Payment.findOne({ razorpayOrderId: orderId, user: req.user._id });
  if (!payment) {
    throw new CustomError("payment not found", 404);
  }
  if (!isValidSignature({ orderId, paymentId, signature })) {
    throw new CustomError("payment verification failed", 400);
  }
  if (payment.status === "completed") {
    return paidResponse(res, payment); // verified already
  }

  const paid = { status: "completed", razorpayPaymentId: paymentId, razorpaySignature: signature, paidAt: new Date() };

  // normal case: the stock is still reserved. the status change is the claim, so this runs once
  const claimed = await Payment.findOneAndUpdate(
    { _id: payment._id, status: "pending" },
    { $set: paid, $unset: { expiresAt: 1 } },
    { new: true }
  );
  if (claimed) {
    await confirmOrders(claimed, "pending");
    return paidResponse(res, claimed);
  }

  // paid after the reservation was released: take the stock again, or refund
  const late = await Payment.findOneAndUpdate(
    { _id: payment._id, status: { $in: ["expired", "cancelled"] } },
    { $set: paid },
    { new: true }
  );
  if (!late) {
    const current = await Payment.findById(payment._id);
    if (current.status === "completed") return paidResponse(res, current);
    throw new CustomError("this payment was already refunded", 409);
  }

  if (await retakeStock(late)) {
    await confirmOrders(late, "cancelled");
    return paidResponse(res, late);
  }

  await refund(late);
  throw new CustomError(
    late.status === "refunded"
      ? "your payment came in after the reserved items were released and some have sold out, the full amount is being refunded"
      : "your payment came in after the reserved items were released and some have sold out, our team will refund the full amount",
    409
  );
});

// =============================== CANCEL UNPAID CHECKOUT =========================
// the buyer closed the payment window: release the reserved stock now instead of after the timeout
exports.cancelPayment = asyncHandler(async (req, res) => {
  const filter = { razorpayOrderId: req.params.razorpayOrderId, user: req.user._id };
  const payment = await releaseCheckout(filter, "cancelled", "cancelled by the buyer before paying");

  if (!payment) {
    const existing = await Payment.findOne(filter).select("status").lean();
    if (!existing) {
      throw new CustomError("payment not found", 404);
    }
    throw new CustomError(
      existing.status === "completed" ? "this order is already paid" : "this checkout is already closed",
      400
    );
  }

  sendResponse(res, 200, { message: "checkout cancelled" });
});

// =============================== ADMIN -- REVENUE =========================
exports.getYears = asyncHandler(async (req, res, next) => {
  let years = await Payment.aggregate([
    // Add a new field "year" extracted from createdAt
    {
      $addFields: { year: { $year: "$createdAt" } },
    },

    //Group by year (this ensures uniqueness)
    { $group: { _id: "$year" } },

    //reshape output
    { $project: { _id: 0, year: "$_id" } },

    //sort ascending
    { $sort: { year: -1 } },
  ]);

  years = years.map((doc) => doc.year);

  sendResponse(res, 200, {
    data: {
      years,
    },
  });
});

exports.getTotalRevenue = asyncHandler(async (req, res, next) => {
  const { year } = req.params;

  const payments = await Payment.aggregate([
    // Get only completed payments
    {
      $match: { status: "completed" },
    },

    // Add a new field "year" extracted from createdAt
    {
      $addFields: { year: { $year: "$createdAt" } },
    },

    // 3️⃣ Filter by the given year
    {
      $match: { year: Number(year) },
    },

    // Remove helper field if you don’t want it in output
    {
      $project: { _id: 0, amount: 1 },
    },
  ]);

  let totalRevenue = 0;

  payments.forEach((payment) => {
    const amt = payment.amount / 100; //for converting into rupees as it in paise
    totalRevenue += amt;
  });

  sendResponse(res, 200, {
    data: {
      totalRevenue,
    },
  });
});

exports.getMonthlyRevenueByYear = asyncHandler(async (req, res, next) => {
  const { year } = req.params;

  const results = await Payment.aggregate([
    // Get only completed payments
    {
      $match: { status: "completed" },
    },

    // Add a new field "year" extracted from createdAt
    {
      $addFields: {
        year: { $year: "$createdAt" },
        month: { $month: "$createdAt" },
      },
    },

    // 3️⃣ Filter by the given year
    {
      $match: { year: Number(year) },
    },

    // Group by month, sum all amounts
    {
      $group: {
        _id: "$month",
        totalAmount: { $sum: "$amount" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Month names
  const monthNames = [
    "",
    "jan",
    "feb",
    "mar",
    "apr",
    "may",
    "jun",
    "jul",
    "aug",
    "sep",
    "oct",
    "nov",
    "dec",
  ];

  // Fill missing months with 0 totalAmount
  const monthlyRevenue = {};
  Array.from({ length: 12 }, (_, i) => {
    const monthNum = i + 1;
    const match = results.find((r) => r._id === monthNum);
    // divide by 100 so that amt converts to rs. as it is in paise
    monthlyRevenue[monthNames[monthNum]] = match ? match.totalAmount / 100 : 0;
  });

  sendResponse(res, 200, {
    data: {
      monthlyRevenue,
    },
  });
});
