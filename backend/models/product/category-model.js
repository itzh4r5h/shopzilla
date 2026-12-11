const mongoose = require("mongoose");
const { CustomError } = require("../../middlewares/error-middleware");

// Attribute Definition Schema
const attributeDefinitionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "attribute name is required"],
    trim: true,
    minlength: [2, "attribute name must be at least 2 characters long"],
    maxlength: [50, "attribute name must not exceed 50 characters"],
  },
});

// Subcategory Schema
const subcategorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "subcategory name is required"],
    index: true,
    trim: true,
    minlength: [2, "subcategory name must be at least 2 characters long"],
    maxlength: [50, "subcategory name must not exceed 50 characters"],
  },
  subcategory_icon: {
    type: String,
    required: [true, "subcategory icon is required"],
    index: true,
    trim: true,
    minlength: [2, "subcategory icon must be at least 2 characters long"],
    maxlength: [20, "subcategory icon must not exceed 20 characters"],
  },
  needSize: { type: Boolean, required: [true, "need size is required"] },
  attributes: [attributeDefinitionSchema],
});

// Main Category Schema
const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "category name is required"],
      unique: true,
      index: true,
      trim: true,
      minlength: [2, "category name must be at least 2 characters long"],
      maxlength: [50, "category name must not exceed 50 characters"],
    },
    category_icon: {
      type: String,
      required: [true, "subcategory icon is required"],
      index: true,
      trim: true,
      minlength: [2, "subcategory icon must be at least 2 characters long"],
      maxlength: [20, "subcategory icon must not exceed 20 characters"],
    },
    subcategories: [subcategorySchema],
  },
  { timestamps: true }
);

categorySchema.pre("save", function (next) {
  // --- check duplicate subcategory ---
  const names = this.subcategories.map((subcategory) =>
    subcategory.name.toLowerCase()
  );
  const seen = new Set();
  const duplicates = [];

  for (const name of names) {
    if (seen.has(name)) {
      duplicates.push(name);
    } else {
      seen.add(name);
    }
  }

  if (duplicates.length > 0) {
    return next(
      new CustomError(`${[...new Set(duplicates)].join(", ")} already exists`)
    );
  }

  // --- check duplicate attributes inside each subcategory ---
  for (const sub of this.subcategories) {
    if (sub.attributes && sub.attributes.length > 0) {
      const attrNames = sub.attributes.map((attr) =>
        attr.name.trim().toLowerCase()
      );
      const seenAttr = new Set();
      const duplicateAttrs = [];

      for (const attr of attrNames) {
        if (seenAttr.has(attr)) {
          duplicateAttrs.push(attr);
        } else {
          seenAttr.add(attr);
        }
      }

      if (duplicateAttrs.length > 0) {
        return next(
          new CustomError(
            `${[...new Set(duplicateAttrs)].join(", ")} already exists`
          )
        );
      }
    }
  }
  next();
});

const Category = mongoose.model("Category", categorySchema);

module.exports = { Category };
