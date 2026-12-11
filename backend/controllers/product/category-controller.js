const { Category } = require("../../models/product/category-model");
const { Product } = require("../../models/product/product-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { validate } = require("../../validators/product/category-validator");

// =========================== HELPERS ====================================

// top categories with their subcategories nested under them
const buildTree = (categories) => {
  const tops = categories.filter((category) => !category.parent);
  return tops.map((top) => ({
    ...top,
    subcategories: categories.filter((category) => category.parent?.equals(top._id)),
  }));
};

const findCategory = async (id) => {
  const category = await Category.findById(id);
  if (!category) {
    throw new CustomError("category not found", 404);
  }
  return category;
};

// a subcategory's options/specs may change, but never in a way that breaks products already using them.
// returns the reasons the change isn't allowed (empty = fine)
const findBreakingChanges = async (subcategory, next) => {
  const inUse = (filter) => Product.exists({ subcategory: subcategory._id, ...filter });
  const problems = [];

  if (next.options) {
    for (const old of subcategory.options) {
      const updated = next.options.find((option) => option.name === old.name);
      if (!updated) {
        if (await inUse({ "options.name": old.name })) problems.push(`option "${old.name}" is used by products`);
      } else if (updated.values.length) {
        const outside = { $elemMatch: { name: old.name, values: { $elemMatch: { $nin: updated.values } } } };
        if (await inUse({ options: outside })) {
          problems.push(`products use ${old.name} values that are no longer allowed`);
        }
      }
    }
  }

  if (next.specs) {
    for (const old of subcategory.specs) {
      const updated = next.specs.find((spec) => spec.name === old.name);
      const used = await inUse({ "specs.name": old.name });
      if (!updated) {
        if (used) problems.push(`spec "${old.name}" is used by products`);
        continue;
      }
      if (updated.type !== old.type && used) {
        problems.push(`spec "${old.name}" can't change type while products use it`);
      } else if (updated.type === "select") {
        const outside = { $elemMatch: { name: old.name, value: { $nin: updated.values } } };
        if (await inUse({ specs: outside })) problems.push(`products use ${old.name} values that are no longer allowed`);
      }
    }

    for (const spec of next.specs) {
      const wasRequired = subcategory.specs.find((old) => old.name === spec.name)?.required;
      if (spec.required && !wasRequired && (await inUse({ "specs.name": { $ne: spec.name } }))) {
        problems.push(`some products don't have "${spec.name}" yet, so it can't be required`);
      }
    }
  }

  return problems;
};

// =========================== PUBLIC ====================================

// active categories with their active subcategories, for menus and the seller's product form
exports.getCategoryTree = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ name: 1 }).lean();
  sendResponse(res, 200, { data: { categories: buildTree(categories) } });
});

// one category; a top category comes with its subcategories, a subcategory with its options and specs
exports.getCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ _id: req.params.id, isActive: true }).lean();
  if (!category) {
    throw new CustomError("category not found", 404);
  }

  if (!category.parent) {
    category.subcategories = await Category.find({ parent: category._id, isActive: true }).sort({ name: 1 }).lean();
  }
  sendResponse(res, 200, { data: { category } });
});

// =========================== ADMIN ====================================

// every category, including inactive ones
exports.getAllCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find().sort({ name: 1 }).lean();
  sendResponse(res, 200, { data: { categories: buildTree(categories) } });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const values = validate("category", req.body);
  const category = await Category.create(values);
  sendResponse(res, 201, { message: "category created", data: { category } });
});

exports.createSubcategory = asyncHandler(async (req, res) => {
  const values = validate("subcategory", req.body);
  const parent = await findCategory(req.params.id);
  if (parent.parent) {
    throw new CustomError("a subcategory can't have subcategories", 400);
  }

  const category = await Category.create({ ...values, parent: parent._id });
  sendResponse(res, 201, { message: "subcategory created", data: { category } });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await findCategory(req.params.id);
  const values = validate(category.parent ? "updateSubcategory" : "updateCategory", req.body);

  if (category.parent) {
    const problems = await findBreakingChanges(category, values);
    if (problems.length) {
      throw new CustomError(problems.join(", "), 409);
    }
  }

  category.set(values);
  await category.save();
  sendResponse(res, 200, { message: "category updated", data: { category } });
});

// only empty categories can be deleted; otherwise set isActive: false to hide them
exports.deleteCategory = asyncHandler(async (req, res) => {
  const category = await findCategory(req.params.id);

  if (!category.parent && (await Category.exists({ parent: category._id }))) {
    throw new CustomError("delete its subcategories first", 409);
  }
  if (category.parent && (await Product.exists({ subcategory: category._id }))) {
    throw new CustomError("products use this subcategory, deactivate it instead", 409);
  }

  await category.deleteOne();
  sendResponse(res, 200, { message: "category deleted" });
});
