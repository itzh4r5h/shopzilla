const { Category } = require("../../models/product/category-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");

// =========================== PUBLIC ====================================

// active categories with their active subcategories, for menus and the seller's product form
exports.getCategoryTree = asyncHandler(async (req, res) => {
  sendResponse(res, 200, { data: { categories: await Category.tree({ isActive: true }) } });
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
