const mongoose = require("mongoose");
const { slugify } = require("../../utils/helpers");
const { SPEC_SCOPES } = require("../../utils/spec-values");

// two levels: a top category (parent = null) and its subcategories.
// products always belong to a subcategory, which defines what the products in it can have:
//   options: what a buyer picks between, each combination is a variant (Size, Color, Storage...)
//   specs:   what a seller describes, shown in the specifications table and used for filters (Material, RAM...)
//            scope "product": one value for the whole product (Material)
//            scope "variant": filled in on each variant, so it can change with the buyer's pick (Weight per size)

const SPEC_TYPES = ["text", "number", "boolean", "select"];

const nameField = (label) => ({
  type: String,
  required: [true, `${label} is required`],
  trim: true,
  minLength: [1, `${label} is required`],
  maxLength: [30, `${label} can't exceed 30 characters`],
});

const optionSchema = new mongoose.Schema(
  {
    name: nameField("option name"),
    // allowed values; empty = any value (e.g. Color is free text)
    values: [nameField("option value")],
    // product photos are grouped by this option's values (e.g. Colour); at most one option per subcategory
    photos: { type: Boolean, default: false },
  },
  { _id: false }
);

const specSchema = new mongoose.Schema(
  {
    name: nameField("spec name"),
    type: {
      type: String,
      enum: { values: SPEC_TYPES, message: `spec type must be one of ${SPEC_TYPES.join(", ")}` },
      default: "text",
    },
    values: [nameField("spec value")], // allowed values for "select"
    scope: {
      type: String,
      enum: { values: SPEC_SCOPES, message: `spec scope must be one of ${SPEC_SCOPES.join(", ")}` },
      default: "product",
    },
    // e.g. "mAh", "GB"; only for number specs
    unit: {
      type: String,
      trim: true,
      maxLength: [10, "unit can't exceed 10 characters"],
      validate: {
        validator(unit) {
          return !unit || this.type === "number";
        },
        message: "unit is only allowed for number specs",
      },
    },
    required: { type: Boolean, default: false }, // every product (or every variant, for variant scope) must fill it in
    filterable: { type: Boolean, default: false }, // shown as a filter on listing pages
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "category name is required"],
      trim: true,
      minLength: [2, "category name must be at least 2 characters long"],
      maxLength: [50, "category name must not exceed 50 characters"],
    },
    // url part, from the name; unique among categories with the same parent
    slug: { type: String, lowercase: true, trim: true },
    icon: {
      type: String,
      required: [true, "icon is required"],
      trim: true,
      maxLength: [30, "icon must not exceed 30 characters"],
    },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "Category", default: null },
    options: [optionSchema], // subcategories only
    specs: [specSchema], // subcategories only
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// same slug allowed under different parents (men/t-shirts and women/t-shirts)
categorySchema.index({ parent: 1, slug: 1 }, { unique: true });

// =========================== VALIDATION ====================================

// first name that appears twice (case-insensitive), or null
const findDuplicate = (names) => {
  const seen = new Set();
  for (const name of names) {
    const key = name.toLowerCase();
    if (seen.has(key)) return name;
    seen.add(key);
  }
  return null;
};

categorySchema.pre("validate", async function () {
  if (this.isModified("name") || !this.slug) {
    this.slug = slugify(this.name || "");
  }

  if (!this.parent) {
    if (this.options.length || this.specs.length) {
      this.invalidate("options", "options and specs belong to subcategories, not top categories");
    }
    return;
  }

  // two levels only: the parent must be a top category
  if (this.isModified("parent")) {
    const parent = await this.constructor.findById(this.parent).select("parent").lean();
    if (!parent) {
      this.invalidate("parent", "parent category not found");
    } else if (parent.parent) {
      this.invalidate("parent", "a subcategory can't have subcategories");
    }
  }

  const duplicateOption = findDuplicate(this.options.map((option) => option.name));
  if (duplicateOption) this.invalidate("options", `option "${duplicateOption}" is listed twice`);
  if (this.options.filter((option) => option.photos).length > 1) {
    this.invalidate("options", "only one option can carry the photos");
  }

  for (const option of this.options) {
    const duplicateValue = findDuplicate(option.values);
    if (duplicateValue) this.invalidate("options", `"${duplicateValue}" is listed twice in ${option.name}`);
  }

  const duplicateSpec = findDuplicate([...this.options, ...this.specs].map((item) => item.name));
  if (duplicateSpec) this.invalidate("specs", `"${duplicateSpec}" is used more than once`);

  for (const spec of this.specs) {
    if (spec.type === "select" && spec.values.length === 0) {
      this.invalidate("specs", `spec "${spec.name}" needs values to select from`);
    }
    if (spec.type !== "select" && spec.values.length > 0) {
      this.invalidate("specs", `only select specs can have values ("${spec.name}")`);
    }
  }
});

// top categories (matching filter) with their subcategories nested under them
categorySchema.statics.tree = async function (filter = {}) {
  const categories = await this.find(filter).sort({ name: 1 }).lean();
  return categories
    .filter((category) => !category.parent)
    .map((top) => ({ ...top, subcategories: categories.filter((category) => category.parent?.equals(top._id)) }));
};

const Category = mongoose.model("Category", categorySchema);

module.exports = { Category, SPEC_TYPES, SPEC_SCOPES };
