const mongoose = require("mongoose");
const { Review } = require("../../models/product/review-model");
const { Product } = require("../../models/product/product-model");
const { Order } = require("../../models/order-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { getPagination, pageInfo } = require("../../utils/pagination");
const { validate } = require("../../validators/product/product-validator");

// =========================== HELPERS ====================================

const REVIEW_SORTS = {
  newest: { createdAt: -1 },
  highest: { rating: -1, createdAt: -1 },
  lowest: { rating: 1, createdAt: -1 },
};

// reviews are shown and written only for listed products
const findActiveProduct = async (productId) => {
  const product = await Product.findOne({ _id: productId, status: "active" }).select("seller rating").lean();
  if (!product) {
    throw new CustomError("product not found", 404);
  }
  return product;
};

// how many reviews gave each star, e.g. { 1: 0, 2: 1, 3: 0, 4: 5, 5: 12 }
const ratingBreakdown = async (productId) => {
  const counts = await Review.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)) } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
  ]);
  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  counts.forEach(({ _id, count }) => (breakdown[_id] = count));
  return breakdown;
};

// ======================= GET REVIEWS OF A PRODUCT ==============================
// ?page, ?limit, ?sort=newest|highest|lowest, ?rating=1..5
exports.getProductReviews = asyncHandler(async (req, res) => {
  const product = await findActiveProduct(req.params.id);
  const paging = getPagination(req.query, { defaultLimit: 10, maxLimit: 50 });

  const filter = { product: product._id };
  const rating = Number(req.query.rating);
  if ([1, 2, 3, 4, 5].includes(rating)) {
    filter.rating = rating;
  }

  const [reviews, total, breakdown] = await Promise.all([
    Review.find(filter)
      .sort(REVIEW_SORTS[req.query.sort] || REVIEW_SORTS.newest)
      .skip(paging.skip)
      .limit(paging.limit)
      .populate("user", "name profilePic.url")
      .select("-product -__v")
      .lean(),
    Review.countDocuments(filter),
    ratingBreakdown(product._id),
  ]);

  sendResponse(res, 200, {
    data: {
      reviews,
      rating: { ...product.rating, breakdown },
      pagination: pageInfo(paging, total),
    },
  });
});

// ======================= GET MY REVIEW OF A PRODUCT ==============================
exports.getMyReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ product: req.params.id, user: req.user._id }).select("-__v").lean();
  sendResponse(res, 200, { data: { review } });
});

// ======================= CREATE OR UPDATE MY REVIEW ==============================
// only buyers who received the product can review it
exports.upsertReview = asyncHandler(async (req, res) => {
  const { rating, comment = "" } = validate("review", req.body);
  const product = await findActiveProduct(req.params.id);

  if (String(product.seller) === String(req.user._id)) {
    throw new CustomError("you can't review your own product", 403);
  }

  const hasReceived = req.user.orderedProducts.some((id) => String(id) === String(product._id));
  if (!hasReceived) {
    throw new CustomError("you can review only products that were delivered to you", 403);
  }

  const result = await Review.findOneAndUpdate(
    { product: product._id, user: req.user._id },
    { $set: { rating, comment } },
    { upsert: true, new: true, runValidators: true, includeResultMetadata: true }
  );
  await Review.refreshProductRating(product._id);

  const isNew = !result.lastErrorObject?.updatedExisting;
  sendResponse(res, isNew ? 201 : 200, {
    message: isNew ? "review added" : "review updated",
    data: { review: result.value },
  });
});

// ======================= DELETE MY REVIEW ==============================
exports.deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ product: req.params.id, user: req.user._id });

  if (!review) {
    throw new CustomError("you haven't reviewed this product", 404);
  }

  await review.deleteOne(); // refreshes the product rating
  sendResponse(res, 200, { message: "review deleted" });
});

// ======================= MY REVIEWS OF AN ORDER'S PRODUCTS ==============================
// one entry per order item, in order, so the order page can show "rate" or "edit review"
exports.getReviewsOfOrderedProducts = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.orderId, user: req.user._id }).select("orderItems.productId");

  if (!order) {
    throw new CustomError("order not found", 404);
  }

  const productIds = order.orderItems.map((item) => item.productId);
  const reviews = await Review.find({ user: req.user._id, product: { $in: productIds } }).select("-__v").lean();
  const byProduct = new Map(reviews.map((review) => [String(review.product), review]));

  const orderedProductReviews = productIds.map((productId) => {
    const review = byProduct.get(String(productId)) ?? null;
    return { productId, isReviewed: Boolean(review), review };
  });

  sendResponse(res, 200, { data: { orderedProductReviews } });
});
