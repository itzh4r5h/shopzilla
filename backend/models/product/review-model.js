const mongoose = require("mongoose");
const { Product } = require("./product-model");

// one review per user per product; the product keeps the average and count

const reviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: [true, "product is required"] },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: [true, "user is required"] },
    rating: {
      type: Number,
      required: [true, "rating is required"],
      min: [1, "rating must be between 1 and 5"],
      max: [5, "rating must be between 1 and 5"],
      validate: { validator: Number.isInteger, message: "rating must be a whole number" },
    },
    comment: { type: String, trim: true, maxLength: [2000, "comment can't exceed 2000 characters"] },
  },
  { timestamps: true }
);

reviewSchema.index({ product: 1, user: 1 }, { unique: true });
reviewSchema.index({ product: 1, createdAt: -1 });

// recomputes the product's rating from all its reviews
reviewSchema.statics.refreshProductRating = async function (productId) {
  const [stats] = await this.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)) } },
    { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);

  await Product.updateOne(
    { _id: productId },
    { $set: { rating: { average: stats ? Math.round(stats.average * 10) / 10 : 0, count: stats?.count ?? 0 } } }
  );
};

reviewSchema.post("save", function () {
  return this.constructor.refreshProductRating(this.product);
});

reviewSchema.post("deleteOne", { document: true, query: false }, function () {
  return this.constructor.refreshProductRating(this.product);
});

const Review = mongoose.model("Review", reviewSchema);

module.exports = { Review };
