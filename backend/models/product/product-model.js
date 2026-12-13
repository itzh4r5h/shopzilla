const mongoose = require("mongoose");
const { Category } = require("./category-model");
const { slugify, randomCode } = require("../../utils/helpers");
const { sameName, checkSpecs } = require("../../utils/spec-values");

// the listing page. what is actually bought is a Variant (one combination of the options)

const MAX_OPTIONS = 3;
const PRODUCT_STATUSES = ["draft", "active", "archived"];

const shortText = (label, max = 30) => ({
  type: String,
  required: [true, `${label} is required`],
  trim: true,
  maxLength: [max, `${label} can't exceed ${max} characters`],
});

const productSchema = new mongoose.Schema(
  {
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: [true, "seller is required"] },

    name: {
      ...shortText("name", 150),
      minLength: [2, "name should be at least 2 characters long"],
    },
    // url part, set once from the name (+ random suffix, names repeat in a marketplace)
    slug: { type: String, lowercase: true, trim: true },
    description: {
      type: String,
      required: [true, "description is required"],
      trim: true,
      minLength: [10, "description should be at least 10 characters long"],
      maxLength: [10000, "description is too long"],
    },
    brand: shortText("brand", 50),

    category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: [true, "category is required"] },
    subcategory: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: [true, "subcategory is required"] },

    // what this product varies by, picked from the subcategory's options, in display order.
    // e.g. [{ name: "Color", values: ["Red", "Black"] }, { name: "Size", values: ["M", "L"] }]
    options: [
      {
        _id: false,
        name: shortText("option name"),
        values: [shortText("option value")],
      },
    ],

    // product-scope specs, the same for every variant.
    // e.g. [{ name: "Material", value: "Cotton" }, { name: "RAM", value: 8 }]
    specs: [
      {
        _id: false,
        name: shortText("spec name"),
        value: { type: mongoose.Schema.Types.Mixed, required: [true, "spec value is required"] },
      },
    ],

    // the option whose values group the photos: the subcategory's photo option (e.g. "Colour")
    // when this product uses it, else null (general images only). kept in step with the category
    photoOption: { type: String, default: null },

    // images per value of the photo option (e.g. the "Red" photos), shared by all its variants.
    // optionValue null = general images of the product
    media: [
      {
        _id: false,
        optionValue: { type: String, default: null },
        images: [
          {
            _id: false,
            url: { type: String, required: [true, "image url is required"] },
            fileId: { type: String, required: [true, "image file id is required"] },
          },
        ],
      },
    ],

    status: {
      type: String,
      enum: { values: PRODUCT_STATUSES, message: `status must be one of ${PRODUCT_STATUSES.join(", ")}` },
      default: "draft",
    },

    // summary of the active variants, kept up to date by the Variant model, for fast listing
    priceRange: { min: Number, max: Number },
    inStock: { type: Boolean, default: false },
    // every value the active variants have for each variant-scope spec, for listing filters
    // e.g. [{ name: "Weight", values: [180, 195] }]
    variantSpecs: [{ _id: false, name: String, values: [mongoose.Schema.Types.Mixed] }],

    // kept up to date by the Review model
    rating: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0, min: 0 },
    },
  },
  { timestamps: true }
);

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ name: "text", brand: "text" });
productSchema.index({ status: 1, category: 1, subcategory: 1 });
productSchema.index({ status: 1, "priceRange.min": 1 });
productSchema.index({ status: 1, "rating.average": -1 });
productSchema.index({ seller: 1, status: 1 });

// =========================== VALIDATION ====================================

const validateOptions = (product, subcategory, errors) => {
  if (product.options.length > MAX_OPTIONS) {
    errors.push(["options", `a product can have at most ${MAX_OPTIONS} options`]);
  }

  const used = new Set();
  for (const option of product.options) {
    const definition = subcategory.options.find((item) => sameName(item.name, option.name));
    if (!definition) {
      errors.push(["options", `"${option.name}" is not an option of ${subcategory.name}`]);
      continue;
    }
    option.name = definition.name; // same spelling as the category

    if (used.has(definition.name)) errors.push(["options", `option "${definition.name}" is listed twice`]);
    used.add(definition.name);

    if (option.values.length === 0) {
      errors.push(["options", `option "${definition.name}" needs at least one value`]);
    }
    if (new Set(option.values.map((value) => value.toLowerCase())).size !== option.values.length) {
      errors.push(["options", `option "${definition.name}" has a value listed twice`]);
    }
    if (definition.values.length) {
      const unknown = option.values.filter((value) => !definition.values.includes(value));
      if (unknown.length) {
        errors.push(["options", `${unknown.join(", ")} not allowed for ${definition.name}`]);
      }
    }
  }
};

const validateSpecs = (product, subcategory, errors) => {
  for (const message of checkSpecs(product.specs, subcategory, "product")) errors.push(["specs", message]);
};

// the subcategory's photo option, if this product uses it
const photoOptionOf = (product, subcategory) => {
  const name = subcategory.options.find((option) => option.photos)?.name;
  return name && product.options.some((option) => option.name === name) ? name : null;
};

const validateMedia = (product, errors) => {
  const photoOption = product.options.find((option) => option.name === product.photoOption);
  const seen = new Set();
  for (const group of product.media) {
    if (group.optionValue !== null && !photoOption?.values.includes(group.optionValue)) {
      errors.push([
        "media",
        photoOption
          ? `images for "${group.optionValue}" don't match a ${photoOption.name} value`
          : "this product's photos aren't grouped by an option, so only general images are allowed",
      ]);
    }
    if (seen.has(group.optionValue)) errors.push(["media", "images are grouped twice for the same value"]);
    seen.add(group.optionValue);
  }
};

productSchema.pre("validate", async function () {
  if (this.isNew && !this.slug && this.name) {
    this.slug = `${slugify(this.name).slice(0, 80)}-${randomCode(6).toLowerCase()}`;
  }

  if (!["category", "subcategory", "options", "specs", "media"].some((path) => this.isModified(path))) {
    return;
  }

  // the subcategory must be a child of the category, options and specs follow its definitions
  const subcategory = this.subcategory && (await Category.findById(this.subcategory).lean());
  if (!subcategory || !subcategory.parent) {
    this.invalidate("subcategory", "subcategory not found");
    return;
  }
  if (!subcategory.parent.equals(this.category)) {
    this.invalidate("subcategory", "subcategory doesn't belong to this category");
  }

  // collected first and recorded at the end, because the validators normalise names
  // (assigning a path after invalidate() would clear its error)
  const errors = [];
  validateOptions(this, subcategory, errors);
  validateSpecs(this, subcategory, errors);
  this.photoOption = photoOptionOf(this, subcategory);
  validateMedia(this, errors);
  // one message per field: a second invalidate() on the same path would replace the first
  const byPath = {};
  for (const [path, message] of errors) (byPath[path] ??= []).push(message);
  for (const [path, messages] of Object.entries(byPath)) this.invalidate(path, messages.join(", "));
});

// after a subcategory's photo option changes: every product in it groups photos by the new one
// (when it uses that option). the name is wrapped in $literal so it's never read as a field path
productSchema.statics.syncPhotoOption = function (subcategoryId, name) {
  const photoOption = { $literal: name ?? null };
  return this.updateMany({ subcategory: subcategoryId }, [
    { $set: { photoOption: { $cond: [{ $in: [photoOption, "$options.name"] }, photoOption, null] } } },
  ]);
};

const Product = mongoose.model("Product", productSchema);

module.exports = { Product, PRODUCT_STATUSES, MAX_OPTIONS };
