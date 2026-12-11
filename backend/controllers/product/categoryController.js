const { Category } = require("../../models/product/Category");
const { Product } = require("../../models/product/Product");
const { CustomError } = require("../../middlewares/error");
const catchAsyncErrors = require("../../middlewares/catchAsyncErrors");
const { formatJoiErrMessage } = require("../../utils/helpers");
const {
  categoryJoiSchema,
  nameJoiSchema,
  attributesJoiSchema,
  subcategoriesJoiSchema,
} = require("../../validators/product/categoryValidator");
const mongoose = require("mongoose");
const { sendResponse } = require("../../utils/response");

// =================== CREATE A WHOLE CATEGORY WITH SUBCATORIES AND THEIR ATTRIBUTES ======================================
exports.createCategory = catchAsyncErrors(async (req, res, next) => {
  const { name, category_icon, subcategories } = req.body;

  const { error } = categoryJoiSchema.validate({
    name,
    category_icon,
    subcategories,
  });

  if (error) {
    return next(new CustomError(formatJoiErrMessage(error), 400));
  }

  await Category.create({ name, category_icon, subcategories });

  sendResponse(res, 201, { message: "category created" });
});

// ============================ UPDATE MAIN CATEGORY NAME ============================================
exports.updateCategoryName = catchAsyncErrors(async (req, res, next) => {
  const { name, icon } = req.body;

  const category = await Category.findById(req.params.id);

  if (!category) {
    return next(new CustomError("category not exists", 404));
  }

  const products = await Product.find({
    category: req.params.id,
  });

  if (products.length > 0) {
    return next(
      new CustomError(
        `cann't update name as it is used in ${products.length} products`,
        400
      )
    );
  }

  const { error } = nameJoiSchema.validate({ name, icon });

  if (error) {
    return next(new CustomError(formatJoiErrMessage(error), 400));
  }

  await Category.findByIdAndUpdate(
    req.params.id,
    { name, category_icon: icon },
    {
      runValidators: true,
      new: true,
    }
  );

  sendResponse(res, 200, { message: "category name updated" });
});

// =========================== ADD SUB CATEGORY UNDER SPECIFIED CATEGORY ==================================
exports.addSubCategory = catchAsyncErrors(async (req, res, next) => {
  const { subcategories } = req.body;

  const category = await Category.findById(req.params.id);

  if (!category) {
    return next(new CustomError("category not exists", 404));
  }

  const { error } = subcategoriesJoiSchema.validate({ subcategories });

  if (error) {
    return next(new CustomError(formatJoiErrMessage(error), 400));
  }

  category.subcategories = [...category.subcategories, ...subcategories];

  await category.save({ validateBeforeSave: true });

  sendResponse(res, 201, {
    message: subcategories.length > 1 ? "subcategories added" : "subcategory added",
  });
});

// ============================= UPDATE SUB-CATEGORY NAME ==============================
exports.updateSubCategoryName = catchAsyncErrors(async (req, res, next) => {
  const { name, icon } = req.body;

  const category = await Category.findById(req.params.id);

  if (!category) {
    return next(new CustomError("category not exists", 404));
  }

  isSubCategoryExists = category.subcategories.find(
    (subcategory) => subcategory._id.toString() === req.params.subId
  );

  if (!isSubCategoryExists) {
    return next(new CustomError("subcategory not exists", 404));
  }

  const products = await Product.find({
    subcategory: isSubCategoryExists.name,
  });

  if (products.length > 0) {
    return next(
      new CustomError(
        `cann't update name as it is used in ${products.length} products`,
        400
      )
    );
  }

  const { error } = nameJoiSchema.validate({ name, icon });

  if (error) {
    return next(new CustomError(formatJoiErrMessage(error), 400));
  }

  category.subcategories.forEach((subcategory) => {
    if (subcategory._id.toString() === req.params.subId) {
      subcategory.name = name;
      subcategory.subcategory_icon = icon;
    }
  });

  await category.save({ validateBeforeSave: true });

  sendResponse(res, 200, { message: "subcategory name updated" });
});

// =========================== UPDATE SUB-CATEGORY ATTRIBUTES ===============================
exports.updateSubCategoryAttriubtes = catchAsyncErrors(
  async (req, res, next) => {
    const { attributes } = req.body;

    const category = await Category.findById(req.params.id);

    if (!category) {
      return next(new CustomError("category not exists", 404));
    }

    isSubCategoryExists = category.subcategories.find(
      (subcategory) => subcategory._id.toString() === req.params.subId
    );

    if (!isSubCategoryExists) {
      return next(new CustomError("subcategory not exists", 404));
    }

    const { error } = attributesJoiSchema.validate({ attributes });

    if (error) {
      return next(new CustomError(formatJoiErrMessage(error), 400));
    }

     const products = await Product.find({
      subcategory: isSubCategoryExists.name,
    });

    if (products.length > 0 && isSubCategoryExists.attributes.length > attributes.length) {
      return next(
        new CustomError(
          `you can't remove attributes as it is used in ${products.length} products`,
          400
        )
      );
    }

    category.subcategories.forEach((subcategory) => {
      if (subcategory._id.toString() === req.params.subId) {
        subcategory.attributes = attributes;
      }
    });

    await category.save({ validateBeforeSave: true });

    sendResponse(res, 200, {
      message: "attributes updated",
      data: {
        category,
      },
    });
  }
);

// =========================== DELETE SUB-CATEGORY ===============================
exports.deleteSubCategory = catchAsyncErrors(async (req, res, next) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    return next(new CustomError("category not exists", 404));
  }

  isSubCategoryExists = category.subcategories.find(
    (subcategory) => subcategory._id.toString() === req.params.subId
  );

  if (!isSubCategoryExists) {
    return next(new CustomError("subcategory not exists", 404));
  }

  const products = await Product.find({
    subcategory: isSubCategoryExists.name,
  });

  if (products.length > 0) {
    return next(
      new CustomError(
        `cann't delete as it is used in ${products.length} products`,
        400
      )
    );
  }

  if (category.subcategories.length > 1) {
    category.subcategories = category.subcategories.filter(
      (subcategory) => subcategory._id.toString() !== req.params.subId
    );
  } else {
    return next(
      new CustomError("cann't delete instead delete whole category", 400)
    );
  }

  await category.save({ validateBeforeSave: true });

  sendResponse(res, 200, {
    message: "subcategory deleted",
    data: {
      category,
    },
  });
});

// =========================== DELETE CATEGORY ===============================
exports.deleteCategory = catchAsyncErrors(async (req, res, next) => {
  const category = await Category.findById(req.params.id);

  if (!category) {
    return next(new CustomError("category not exists", 404));
  }

  const products = await Product.find({ category: req.params.id });

  if (products.length > 0) {
    return next(
      new CustomError(
        `cann't delete as it is used in ${products.length} products`,
        400
      )
    );
  }

  await Category.findByIdAndDelete(req.params.id);

  sendResponse(res, 200, { message: "category deleted" });
});

// =========================== GET ALL CATEGORIES ======================
exports.getAllCategories = catchAsyncErrors(async (req, res, next) => {
  const categories = await Category.aggregate([
    {
      $project: {
        name: 1,
        icon: "$category_icon", // rename field
      },
    },
  ]);

  sendResponse(res, 200, {
    data: {
      categories,
    },
  });
});

// =========================== GET ALL SUB CATEGORIES ======================
exports.getAllSubCategoriesOfSpecifiedCategory = catchAsyncErrors(
  async (req, res, next) => {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return next(new CustomError("category not exists", 404));
    }

    const subcategories = await Category.aggregate([
      {
        $match: { _id: new mongoose.Types.ObjectId(req.params.id) },
      },
      { $unwind: "$subcategories" },
      {
        $project: {
          _id: "$subcategories._id",
          name: "$subcategories.name",
          icon: "$subcategories.subcategory_icon",
        },
      },
    ]);

    sendResponse(res, 200, {
      data: {
        subcategories,
      },
    });
  }
);

// =========================== GET ALL ATTRIBUTES OF SUB CATEGORY ======================
exports.getAllAttributesOfSubCategory = catchAsyncErrors(
  async (req, res, next) => {
    const category = await Category.findById(req.params.id);

    if (!category) {
      return next(new CustomError("category not exists", 404));
    }

    isSubCategoryExists = category.subcategories.find(
      (subcategory) => subcategory._id.toString() === req.params.subId
    );

    if (!isSubCategoryExists) {
      return next(new CustomError("subcategory not exists", 404));
    }

    const attributes = await Category.aggregate([
      {
        $match: { _id: new mongoose.Types.ObjectId(req.params.id) },
      },
      { $unwind: "$subcategories" },
      {
        $match: {
          "subcategories._id": new mongoose.Types.ObjectId(req.params.subId),
        },
      },
      {
        $unwind: "$subcategories.attributes",
      },
      {
        $replaceRoot: { newRoot: "$subcategories.attributes" },
      },
    ]);

    sendResponse(res, 200, {
      data: {
        attributes,
      },
    });
  }
);

exports.getAllCategoriesAndSubCategories = catchAsyncErrors(
  async (req, res, next) => {
    const categories = await Category.aggregate([
      {
        $project: {
          _id: 1,
          name: 1,
          subcategories: {
            $map: {
              input: "$subcategories",
              as: "sub",
              in: {
                _id: "$$sub._id",
                name: "$$sub.name",
              },
            },
          },
        },
      },
    ]);

    sendResponse(res, 200, {
      data: {
        categories,
      },
    });
  }
);
