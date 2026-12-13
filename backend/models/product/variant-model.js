const mongoose = require("mongoose");
const { Product } = require("./product-model");
const { Category } = require("./category-model");
const { generateSKU } = require("../../utils/helpers");
const { checkSpecs } = require("../../utils/spec-values");

// one purchasable item: one combination of the product's options, with its own sku, price and stock.
// a product without options has exactly one variant with no optionValues

const variantSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: [true, "product is required"] },
    // copied from the product, so ownership checks don't need to load it
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    // one value per product option, in the product's option order
    // e.g. [{ name: "Color", value: "Red" }, { name: "Size", value: "M" }]
    optionValues: [
      {
        _id: false,
        name: { type: String, required: true, trim: true },
        value: { type: String, required: true, trim: true },
      },
    ],
    // "Color:Red|Size:M", unique per product so a combination can't be added twice
    optionKey: { type: String, default: "" },

    // the subcategory's variant-scope specs, which can differ between variants
    // e.g. [{ name: "Weight", value: 180 }, { name: "Processor", value: "A18" }]
    specs: [
      {
        _id: false,
        name: { type: String, required: [true, "spec name is required"], trim: true },
        value: { type: mongoose.Schema.Types.Mixed, required: [true, "spec value is required"] },
      },
    ],

    sku: {
      type: String,
      trim: true,
      uppercase: true,
      maxLength: [40, "sku can't exceed 40 characters"],
    },

    price: { type: Number, required: [true, "price is required"], min: [0, "price can't be negative"] },
    // maximum retail price, the "was" price shown crossed out; must be >= price
    mrp: {
      type: Number,
      min: [0, "mrp can't be negative"],
      validate: {
        validator: function (mrp) {
          return mrp == null || mrp >= this.price;
        },
        message: "mrp can't be lower than the price",
      },
    },
    stock: {
      type: Number,
      default: 0,
      min: [0, "stock can't be negative"],
      validate: { validator: Number.isInteger, message: "stock must be a whole number" },
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

variantSchema.index({ sku: 1 }, { unique: true });
variantSchema.index({ product: 1, optionKey: 1 }, { unique: true });
variantSchema.index({ seller: 1 });

// =========================== VALIDATION ====================================

variantSchema.pre("validate", async function () {
  if (!this.isNew && !["optionValues", "product", "specs"].some((path) => this.isModified(path))) return;

  const product = await Product.findById(this.product).select("seller brand options subcategory").lean();
  if (!product) {
    this.invalidate("product", "product not found");
    return;
  }
  this.seller = product.seller;

  // variant-scope specs follow the product's subcategory, like the product's own specs do
  const subcategory = await Category.findById(product.subcategory).select("name specs").lean();
  const specErrors = subcategory ? checkSpecs(this.specs, subcategory, "variant") : ["the product's subcategory is gone"];

  // exactly one value for every product option, each one of that option's values.
  // errors are recorded at the end: assigning optionValues would clear an earlier invalidate()
  const errors = [];
  const ordered = [];
  for (const option of product.options) {
    const given = this.optionValues.find((item) => item.name.toLowerCase() === option.name.toLowerCase());
    if (!given) {
      errors.push(`${option.name} is required`);
      continue;
    }
    const value = option.values.find((item) => item.toLowerCase() === given.value.toLowerCase());
    if (!value) {
      errors.push(`${given.value} is not a ${option.name} of this product`);
      continue;
    }
    ordered.push({ name: option.name, value });
  }
  if (this.optionValues.length > product.options.length) {
    errors.push("this variant has options the product doesn't have");
  }

  if (specErrors.length) this.invalidate("specs", specErrors.join(", "));
  if (errors.length) {
    this.invalidate("optionValues", errors.join(", "));
    return;
  }

  this.optionValues = ordered;
  this.optionKey = ordered.map((item) => `${item.name}:${item.value}`).join("|");

  if (!this.sku) {
    this.sku = generateSKU({ brand: product.brand, productId: product._id, optionValues: ordered });
  }
});

// =========================== PRODUCT SUMMARY ====================================

// recomputes the product's priceRange, inStock and variantSpecs from its active variants
variantSchema.statics.refreshProductSummary = async function (productId) {
  const [{ totals: [summary], specs }] = await this.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), isActive: true } },
    {
      $facet: {
        totals: [{ $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" }, stock: { $sum: "$stock" } } }],
        specs: [
          { $unwind: "$specs" },
          { $group: { _id: "$specs.name", values: { $addToSet: "$specs.value" } } },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);

  const variantSpecs = specs.map(({ _id, values }) => ({ name: _id, values }));
  await Product.updateOne(
    { _id: productId },
    summary
      ? { $set: { priceRange: { min: summary.min, max: summary.max }, inStock: summary.stock > 0, variantSpecs } }
      : { $unset: { priceRange: 1 }, $set: { inStock: false, variantSpecs: [] } }
  );
};

variantSchema.post("save", function () {
  return this.constructor.refreshProductSummary(this.product);
});

variantSchema.post("deleteOne", { document: true, query: false }, function () {
  return this.constructor.refreshProductSummary(this.product);
});

// =========================== STOCK ====================================

// takes qty from stock in one query, so two buyers can never get the last item.
// returns the updated variant, or null if it's inactive or not enough is left
variantSchema.statics.takeStock = async function (variantId, qty) {
  const variant = await this.findOneAndUpdate(
    { _id: variantId, isActive: true, stock: { $gte: qty } },
    { $inc: { stock: -qty } },
    { new: true }
  );
  if (variant && variant.stock === 0) await this.refreshProductSummary(variant.product);
  return variant;
};

// puts stock back, e.g. when an order is cancelled or a payment fails
variantSchema.statics.releaseStock = async function (variantId, qty) {
  const variant = await this.findOneAndUpdate({ _id: variantId }, { $inc: { stock: qty } }, { new: true });
  if (variant && variant.stock === qty) await this.refreshProductSummary(variant.product);
  return variant;
};

const Variant = mongoose.model("Variant", variantSchema);

module.exports = { Variant };
