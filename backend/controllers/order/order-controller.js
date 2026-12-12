const mongoose = require("mongoose");
const { Order, ORDER_LIST_FIELDS } = require("../../models/order-model");
const { Payment } = require("../../models/payment-model");
const { Cart } = require("../../models/cart-model");
const { Seller } = require("../../models/seller-model");
const { Variant } = require("../../models/product/variant-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { getPagination, pageInfo } = require("../../utils/pagination");
const { unavailableReason, roundMoney } = require("../../utils/availability");
const { variantImage } = require("../../utils/product-media");
const { CHECKOUT_TTL } = require("../../utils/checkout");
const { razorpay } = require("../../utils/razorpay");
const { commissionOf } = require("../../utils/earnings");
const { validate } = require("../../validators/order-validator");

const FREE_SHIPPING_ABOVE = 500; // per order (each seller ships separately)
const SHIPPING_FEE = 79;

// =========================== CHECKOUT HELPERS ====================================

// the address the orders ship to: the one asked for, else the default one
const pickAddress = (user, addressId) => {
  const address = addressId
    ? user.shippingAddress.id(addressId)
    : user.shippingAddress.find((item) => item.isDefault);

  if (!address) {
    throw addressId
      ? new CustomError("address not found", 404)
      : new CustomError("add a shipping address first", 400);
  }

  const { address: line, city, state, country, pinCode, mobileNumber } = address;
  return { name: user.name, address: line, city, state, country, pinCode: String(pinCode), mobileNumber: String(mobileNumber) };
};

// what is being bought: the "buy now" item, or everything in the cart
const checkoutLines = async (userId, buyNow) => {
  if (buyNow) {
    return { lines: [{ variant: buyNow.variantId, quantity: buyNow.quantity }], fromCart: false };
  }

  const cart = await Cart.findOne({ user: userId }).lean();
  if (!cart?.items.length) {
    throw new CustomError("your cart is empty", 400);
  }
  return { lines: cart.items, fromCart: true };
};

// loads the variants being bought. from the cart, items that can't be bought are skipped
// (they stay in the cart); for "buy now" they are an error
const loadBuyable = async (lines, user, { skipUnavailable }) => {
  const variants = await Variant.find({ _id: { $in: lines.map((line) => line.variant) } })
    .populate("product", "name slug status options media")
    .lean();
  const byId = new Map(variants.map((variant) => [String(variant._id), variant]));

  const buyable = [];
  const skipped = [];

  for (const { variant: variantId, quantity } of lines) {
    const variant = byId.get(String(variantId));
    if (!variant || !variant.product) {
      if (!skipUnavailable) throw new CustomError("product not found", 404);
      continue;
    }

    const reason = String(variant.seller) === String(user._id)
      ? "you can't buy your own product"
      : unavailableReason(variant, quantity);

    if (reason) {
      if (!skipUnavailable) throw new CustomError(reason, 400);
      skipped.push({ variant: variant._id, name: variant.product.name, reason });
      continue;
    }
    buyable.push({ variant, quantity });
  }

  if (!buyable.length) {
    throw new CustomError("none of the items in your cart can be bought right now", 400);
  }
  return { buyable, skipped };
};

const releaseLines = (lines) =>
  Promise.all(lines.map(({ variant, quantity }) => Variant.releaseStock(variant._id, quantity)));

// takes the stock of every line, or none of it: if one fails, what was taken is put back
const reserveStock = async (buyable) => {
  const taken = [];
  for (const line of buyable) {
    const updated = await Variant.takeStock(line.variant._id, line.quantity);
    if (!updated) {
      await releaseLines(taken);
      throw new CustomError(`${line.variant.product.name} just sold out in that quantity, please check your cart`, 409);
    }
    taken.push(line);
  }
};

// one order per seller, with copies of the items and address
const buildOrders = async (buyable, { user, paymentId, shippingAddress }) => {
  const bySeller = new Map();
  for (const line of buyable) {
    const seller = String(line.variant.seller);
    bySeller.set(seller, [...(bySeller.get(seller) ?? []), line]);
  }

  const shops = await Seller.find({ user: { $in: [...bySeller.keys()] } }).select("user shopName").lean();
  const shopNames = new Map(shops.map((shop) => [String(shop.user), shop.shopName]));

  return [...bySeller].map(([seller, lines]) => {
    const items = lines.map(({ variant, quantity }) => ({
      variant: variant._id,
      product: variant.product._id,
      name: variant.product.name,
      slug: variant.product.slug,
      optionValues: variant.optionValues,
      sku: variant.sku,
      image: variantImage(variant.product, variant.optionValues),
      price: variant.price,
      mrp: variant.mrp,
      quantity,
      commission: commissionOf(variant.price * quantity),
    }));
    const sum = (field) => roundMoney(items.reduce((total, item) => total + field(item), 0));
    const itemsPrice = sum((item) => item.price * item.quantity);
    const commission = sum((item) => item.commission);
    const shippingPrice = itemsPrice > FREE_SHIPPING_ABOVE ? 0 : SHIPPING_FEE;
    const totalPrice = roundMoney(itemsPrice + shippingPrice);

    return {
      _id: new mongoose.Types.ObjectId(),
      user: user._id,
      seller,
      shopName: shopNames.get(seller),
      payment: paymentId,
      items,
      shippingAddress,
      itemsPrice,
      shippingPrice,
      totalPrice,
      commission,
      sellerEarnings: roundMoney(totalPrice - commission),
      statusHistory: [{ status: "pending", at: new Date() }],
    };
  });
};

const createRazorpayOrder = async (amount, receipt) => {
  try {
    return await razorpay.orders.create({ amount, currency: "INR", receipt });
  } catch (err) {
    console.error("[checkout] razorpay order failed:", err?.error?.description ?? err?.message);
    throw new CustomError("couldn't start the payment, please try again", 502);
  }
};

// ========================== CHECKOUT ================================
// reserves the stock, creates one pending order per seller and one razorpay payment for all of them.
// the stock is released if the payment isn't completed within CHECKOUT_TTL
exports.checkout = asyncHandler(async (req, res) => {
  const { addressId, buyNow } = validate("checkout", req.body);

  const shippingAddress = pickAddress(req.user, addressId);
  const { lines, fromCart } = await checkoutLines(req.user._id, buyNow);
  const { buyable, skipped } = await loadBuyable(lines, req.user, { skipUnavailable: fromCart });

  await reserveStock(buyable);

  const paymentId = new mongoose.Types.ObjectId();
  try {
    const orders = await buildOrders(buyable, { user: req.user, paymentId, shippingAddress });
    const total = roundMoney(orders.reduce((sum, order) => sum + order.totalPrice, 0));
    const razorpayOrder = await createRazorpayOrder(Math.round(total * 100), String(paymentId));

    const payment = await Payment.create({
      _id: paymentId,
      user: req.user._id,
      orders: orders.map((order) => order._id),
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      fromCart,
      expiresAt: new Date(Date.now() + CHECKOUT_TTL),
    });
    await Order.insertMany(orders);

    sendResponse(res, 201, {
      message: "order placed, complete the payment",
      data: {
        payment: {
          razorpayOrderId: payment.razorpayOrderId,
          amount: payment.amount,
          currency: payment.currency,
          keyId: process.env.RAZORPAY_KEY_ID,
          expiresAt: payment.expiresAt,
        },
        orders: orders.map(({ _id, shopName, items, itemsPrice, shippingPrice, totalPrice }) => ({
          _id, shopName, items, itemsPrice, shippingPrice, totalPrice,
        })),
        total,
        skipped,
      },
    });
  } catch (err) {
    await releaseLines(buyable);
    await Promise.all([Payment.deleteOne({ _id: paymentId }), Order.deleteMany({ payment: paymentId })]);
    throw err;
  }
});

// ========================== MY ORDERS ================================
// paid orders only; ?status filters, newest first
exports.getMyOrders = asyncHandler(async (req, res) => {
  const paging = getPagination(req.query, { defaultLimit: 10 });
  const filter = { user: req.user._id, isPaid: true };
  if (ORDER_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(paging.skip).limit(paging.limit).select(ORDER_LIST_FIELDS).lean(),
    Order.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { orders, pagination: pageInfo(paging, total) } });
});

// ========================== MY ORDER ================================
exports.getMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id, isPaid: true }).select("-__v").lean();

  if (!order) {
    throw new CustomError("order not found", 404);
  }

  sendResponse(res, 200, { data: { order } });
});
