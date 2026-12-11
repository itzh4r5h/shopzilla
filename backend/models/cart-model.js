const mongoose = require("mongoose");

// one cart per user; each item is one variant (the exact thing being bought) and a quantity.
// prices and stock are always read live from the variant, never stored here

const CART_LIMITS = {
  MAX_ITEMS: 50, // different variants in one cart
  MAX_QUANTITY: 10, // of one variant
};

const cartItemSchema = new mongoose.Schema(
  {
    variant: { type: mongoose.Schema.Types.ObjectId, ref: "Variant", required: [true, "variant is required"] },
    quantity: {
      type: Number,
      required: [true, "quantity is required"],
      min: [1, "quantity must be at least 1"],
      max: [CART_LIMITS.MAX_QUANTITY, `you can buy at most ${CART_LIMITS.MAX_QUANTITY} of one item`],
      validate: { validator: Number.isInteger, message: "quantity must be a whole number" },
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    items: {
      type: [cartItemSchema],
      validate: {
        validator: (items) => items.length <= CART_LIMITS.MAX_ITEMS,
        message: `your cart can hold at most ${CART_LIMITS.MAX_ITEMS} items`,
      },
    },
  },
  // two requests changing the same cart at once: the second save fails instead of overwriting the first
  { timestamps: true, optimisticConcurrency: true }
);

// the user's cart, created empty on first use
cartSchema.statics.forUser = function (userId) {
  return this.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId, items: [] } },
    { upsert: true, new: true }
  );
};

const Cart = mongoose.model("Cart", cartSchema);

module.exports = { Cart, CART_LIMITS };
