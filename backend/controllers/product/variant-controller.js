const { Variant } = require("../../models/product/variant-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { getPagination, pageInfo } = require("../../utils/pagination");
const { managedScope, findManagedProduct, findManagedVariant } = require("../../utils/product-access");
const { validate } = require("../../validators/product/variant-validator");

// a published product must keep at least one active variant
const ensureNotLastActive = async (product, variant) => {
  if (product.status !== "active" || !variant.isActive) return;

  const activeCount = await Variant.countDocuments({ product: product._id, isActive: true });
  if (activeCount <= 1) {
    throw new CustomError("a published product needs at least one active variant, unpublish it first", 400);
  }
};

// =========================== SELLER / ADMIN ====================================

exports.createVariant = asyncHandler(async (req, res) => {
  const values = validate("createVariant", req.body);
  const product = await findManagedProduct(req.user, req.params.id);

  const variant = await Variant.create({ ...values, product: product._id });
  sendResponse(res, 201, { message: "variant created", data: { variant } });
});

exports.getProductVariants = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const variants = await Variant.find({ product: product._id }).sort({ createdAt: 1 }).lean();
  sendResponse(res, 200, { data: { variants } });
});

exports.updateVariant = asyncHandler(async (req, res) => {
  const values = validate("updateVariant", req.body);
  const { product, variant } = await findManagedVariant(req.user, req.params.id, req.params.variantId);

  if (values.isActive === false) {
    await ensureNotLastActive(product, variant);
  }

  variant.set(values);
  await variant.save();
  sendResponse(res, 200, { message: "variant updated", data: { variant } });
});

// sets the stock to a new amount (e.g. after a delivery from the supplier)
exports.updateVariantStock = asyncHandler(async (req, res) => {
  const { stock } = validate("stock", req.body);
  const { variant } = await findManagedVariant(req.user, req.params.id, req.params.variantId);

  variant.stock = stock;
  await variant.save();
  sendResponse(res, 200, { message: "stock updated", data: { variant } });
});

exports.deleteVariant = asyncHandler(async (req, res) => {
  const { product, variant } = await findManagedVariant(req.user, req.params.id, req.params.variantId);

  await ensureNotLastActive(product, variant);
  await variant.deleteOne();
  sendResponse(res, 200, { message: "variant deleted" });
});

// out of stock variants with their product, own ones for sellers, all for admins
exports.getOutOfStockVariants = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query);
  const filter = { ...managedScope(req.user), stock: 0 };

  const [variants, total] = await Promise.all([
    Variant.find(filter)
      .populate("product", "name slug status")
      .sort({ updatedAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Variant.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { variants, ...pageInfo(pagination, total) } });
});
