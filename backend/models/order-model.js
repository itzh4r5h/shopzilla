const mongoose = require("mongoose");

// one order per seller per checkout. items and address are copies taken at checkout,
// so an order never changes when the product, price or address changes later

// the steps a paid order goes through, in order; sellers move it one step at a time
const FULFILMENT_STEPS = ["confirmed", "processing", "shipped", "dispatched", "out for delivery", "delivered"];
const ORDER_STATUSES = ["pending", ...FULFILMENT_STEPS, "cancelled"];

const orderItemSchema = new mongoose.Schema(
  {
    variant: { type: mongoose.Schema.Types.ObjectId, ref: "Variant", required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    slug: String,
    optionValues: [{ _id: false, name: String, value: String }],
    sku: String,
    image: String,
    price: { type: Number, required: true },
    mrp: Number,
    quantity: { type: Number, required: true, min: 1 },
    // the platform's cut of this product line (price * quantity)
    commission: { type: Number, required: true },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    shopName: String,
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "Payment", required: true },

    items: {
      type: [orderItemSchema],
      validate: { validator: (items) => items.length > 0, message: "an order needs at least one item" },
    },

    shippingAddress: {
      name: String,
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      country: { type: String, required: true },
      pinCode: { type: String, required: true },
      mobileNumber: { type: String, required: true },
    },

    itemsPrice: { type: Number, required: true },
    shippingPrice: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    // fixed at checkout: the platform's cut (sum of the items' commission), and what the seller
    // gets: totalPrice - commission (shipping stays with the seller, who ships)
    commission: { type: Number, required: true },
    sellerEarnings: { type: Number, required: true },

    status: { type: String, enum: ORDER_STATUSES, default: "pending" },
    isPaid: { type: Boolean, default: false },
    statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now } }],
    cancelReason: String,
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, isPaid: 1, createdAt: -1 });
orderSchema.index({ seller: 1, isPaid: 1, status: 1, createdAt: -1 });
orderSchema.index({ payment: 1 });

const Order = mongoose.model("Order", orderSchema);

// what order lists show, without the full items and address
const ORDER_LIST_FIELDS = "seller shopName items.name items.image items.quantity totalPrice status isPaid createdAt";

module.exports = { Order, ORDER_STATUSES, FULFILMENT_STEPS, ORDER_LIST_FIELDS };
