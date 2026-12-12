const mongoose = require("mongoose");
const { slugify } = require("../utils/helpers");

// a user's shop: created by the seller application, which an admin approves or rejects.
// approving it makes the user a seller

const SELLER_STATUSES = ["pending", "approved", "rejected"];

const sellerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },

    shopName: {
      type: String,
      trim: true,
      required: [true, "shop name is required"],
      minLength: [3, "shop name should be at least 3 characters long"],
      maxLength: [60, "shop name can't exceed 60 characters"],
    },
    // from the shop name, unique so two shops can't share a name
    shopSlug: { type: String, unique: true },
    description: {
      type: String,
      trim: true,
      required: [true, "shop description is required"],
      maxLength: [1000, "shop description can't exceed 1000 characters"],
    },

    // where the shop is, orders are picked up from here
    address: {
      address: { type: String, trim: true, required: [true, "shop address is required"], maxLength: 255 },
      city: { type: String, trim: true, required: [true, "city is required"], maxLength: 85 },
      state: { type: String, trim: true, required: [true, "state is required"], maxLength: 85 },
      country: { type: String, trim: true, required: [true, "country is required"], maxLength: 85 },
      pinCode: { type: String, trim: true, required: [true, "pin code is required"], match: [/^\d{6}$/, "pin code must be exactly 6 digits"] },
    },
    phone: {
      type: String,
      trim: true,
      required: [true, "phone number is required"],
      match: [/^\d{10}$/, "phone number must be exactly 10 digits"],
    },

    status: { type: String, enum: SELLER_STATUSES, default: "pending" },
    rejectionReason: { type: String, trim: true, maxLength: 500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,

    // product limit set by an admin for this seller only; null = the platform setting
    maxProducts: {
      type: Number,
      default: null,
      min: [0, "product limit can't be negative"],
      validate: { validator: (value) => value === null || Number.isInteger(value), message: "product limit must be a whole number" },
    },
  },
  { timestamps: true }
);

sellerSchema.index({ status: 1, createdAt: 1 });

sellerSchema.pre("validate", function () {
  if (this.isModified("shopName")) {
    this.shopSlug = slugify(this.shopName);
  }
});

const Seller = mongoose.model("Seller", sellerSchema);

module.exports = { Seller, SELLER_STATUSES };
