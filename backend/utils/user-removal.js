// everything that has to happen before a user account is deleted
const { CustomError } = require("../middlewares/error-middleware");
const { Order, FULFILMENT_STEPS } = require("../models/order-model");
const { Payment } = require("../models/payment-model");
const { Cart } = require("../models/cart-model");
const { Seller } = require("../models/seller-model");
const { Product } = require("../models/product/product-model");
const { Review } = require("../models/product/review-model");
const { releaseCheckout } = require("./checkout");
const { removeProducts } = require("./product-removal");

// paid, but not delivered yet
const IN_PROGRESS = FULFILMENT_STEPS.slice(0, -1);

// a user with orders still on their way (as buyer or seller) can't be deleted, or those orders get stuck
const ensureUserCanBeDeleted = async (userId) => {
  const busy = await Order.exists({
    isPaid: true,
    status: { $in: IN_PROGRESS },
    $or: [{ user: userId }, { seller: userId }],
  });
  if (busy) {
    throw new CustomError("this user has orders that aren't delivered yet, delete the account once they are", 409);
  }
};

// removes the user's data. past orders and payments stay as records (they hold their own copies).
// safe to run again if it stops halfway, so the user document is deleted only after this
const removeUserData = async (userId) => {
  // unpaid checkouts: put the reserved stock back
  const pending = await Payment.find({ user: userId, status: "pending" }).select("_id").lean();
  for (const { _id } of pending) {
    await releaseCheckout({ _id }, "cancelled", "account deleted");
  }

  // the user's reviews, then the ratings of the products they reviewed
  const reviewed = await Review.distinct("product", { user: userId });
  await Review.deleteMany({ user: userId });
  await Promise.all(reviewed.map((productId) => Review.refreshProductRating(productId)));

  // a seller's products, shop and the cart
  await removeProducts(await Product.distinct("_id", { seller: userId }));
  await Promise.all([Seller.deleteOne({ user: userId }), Cart.deleteOne({ user: userId })]);
};

module.exports = { ensureUserCanBeDeleted, removeUserData };
