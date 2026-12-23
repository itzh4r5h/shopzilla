// what sellers and admins share: managing products, their images and variants, and fulfilling orders.
// sellers only reach their own (managedScope / findManaged*), admins reach everything
const mongoose = require("mongoose");
const { Product } = require("../models/product/product-model");
const { Variant } = require("../models/product/variant-model");
const { Seller } = require("../models/seller-model");
const { User } = require("../models/user-model");
const { Order, FULFILMENT_STEPS, ORDER_STATUSES, ORDER_LIST_FIELDS } = require("../models/order-model");
const { Setting, productLimitOf } = require("../models/setting-model");
const { CustomError } = require("../middlewares/error-middleware");
const asyncHandler = require("../utils/async-handler");
const { sendResponse } = require("../utils/response");
const { getPagination, pageInfo } = require("../utils/pagination");
const { toObjectId } = require("../utils/helpers");
const { isAdmin, managedScope, findManagedProduct, findManagedVariant } = require("../utils/product-access");
const { uploadImages, deleteImages, imageFolders } = require("../utils/upload-images");
const { IMAGE_LIMITS } = require("../utils/image-limits");
const { toCard, imageCount, PUBLIC_CARD_FIELDS } = require("../utils/product-media");
const { removeProducts } = require("../utils/product-removal");
const { roundMoney } = require("../utils/availability");
const { validate: validateProduct } = require("../validators/product/product-validator");
const { validate: validateVariant } = require("../validators/product/variant-validator");
const { validate: validateOrder } = require("../validators/order-validator");

const CARD_FIELDS = `${PUBLIC_CARD_FIELDS} status seller`; // sellers and admins also see these

// =========================== PRODUCT HELPERS ====================================

// once variants exist, options may only gain values: same option names in the same order,
// and no value a variant uses may be removed
const ensureOptionsFitVariants = async (product, nextOptions) => {
  const variants = await Variant.find({ product: product._id }).select("optionValues").lean();
  if (!variants.length) return;

  const names = (options) => options.map((option) => option.name.toLowerCase()).join("|");
  if (names(nextOptions) !== names(product.options)) {
    throw new CustomError("options can't be added, removed or reordered while the product has variants", 409);
  }

  for (const variant of variants) {
    for (const { name, value } of variant.optionValues) {
      const option = nextOptions.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!option.values.some((item) => item.toLowerCase() === value.toLowerCase())) {
        throw new CustomError(`${name} "${value}" is used by a variant, delete that variant first`, 409);
      }
    }
  }
};

// an active product must have an active variant and at least one image
const ensureCanBeActive = async (product) => {
  if (!(await Variant.exists({ product: product._id, isActive: true }))) {
    throw new CustomError("add at least one active variant before publishing", 400);
  }
  if (!product.media.some((group) => group.images.length)) {
    throw new CustomError("add at least one image before publishing", 400);
  }
};

// 403 once a seller has as many products as their limit allows (drafts and archived ones count too)
const ensureUnderProductLimit = async (sellerId) => {
  const [shop, settings, count] = await Promise.all([
    Seller.findOne({ user: sellerId }).select("maxProducts").lean(),
    Setting.current(),
    Product.countDocuments({ seller: sellerId }),
  ]);

  const limit = productLimitOf(shop, settings);
  if (count >= limit) {
    throw new CustomError(`you can have at most ${limit} products, delete one or ask an admin for a higher limit`, 403);
  }
};

// =========================== PRODUCTS ====================================

// sellers only: the route blocks admins
exports.createProduct = asyncHandler(async (req, res) => {
  const values = validateProduct("createProduct", req.body);
  await ensureUnderProductLimit(req.user._id);

  const product = await Product.create({ ...values, seller: req.user._id });
  sendResponse(res, 201, { message: "product created as draft", data: { product } });
});

// sellers see their own products, admins see every product (optionally ?seller=<user id>).
// ?status=draft|active|archived, ?inStock=true|false (false = out of stock), ?q search
exports.getManagedProducts = asyncHandler(async (req, res) => {
  const paging = getPagination(req.query);
  const filter = managedScope(req.user);
  if (isAdmin(req.user) && req.query.seller) filter.seller = toObjectId(req.query.seller, "seller");
  if (req.query.status) filter.status = req.query.status;
  if (["true", "false"].includes(req.query.inStock)) filter.inStock = req.query.inStock === "true";
  if (req.query.q) filter.$text = { $search: String(req.query.q) };

  const [products, total] = await Promise.all([
    Product.find(filter).select(CARD_FIELDS).sort({ updatedAt: -1 }).skip(paging.skip).limit(paging.limit).lean(),
    Product.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { products: products.map(toCard), pagination: pageInfo(paging, total) } });
});

// full product with all its variants, including inactive ones
exports.getManagedProduct = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const variants = await Variant.find({ product: product._id }).sort({ createdAt: 1 }).lean();
  sendResponse(res, 200, { data: { product, variants } });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const values = validateProduct("updateProduct", req.body);
  const product = await findManagedProduct(req.user, req.params.id);

  if (values.options) {
    await ensureOptionsFitVariants(product, values.options);
  }
  // variant specs are checked against the subcategory, so it can't change under them
  const movesSubcategory = values.subcategory && !product.subcategory.equals(values.subcategory);
  if (movesSubcategory && (await Variant.exists({ product: product._id, "specs.0": { $exists: true } }))) {
    throw new CustomError("the subcategory can't change while variants have specs, remove their specs first", 409);
  }

  product.set(values);
  await product.save();
  sendResponse(res, 200, { message: "product updated", data: { product } });
});

// renames one value of an option, e.g. Colour "Silver" -> "White", everywhere the product keeps it:
// the option's values, the photo group of that value and every variant using it.
// skus stay as issued, orders keep their own copy and carts point at variant ids, so they're left alone
exports.renameOptionValue = asyncHandler(async (req, res) => {
  const productId = toObjectId(req.params.id, "product id");
  const { option: optionName, from, to } = validateProduct("renameOption", req.body);
  const product = await findManagedProduct(req.user, productId);

  const option = product.options.find((item) => item.name.toLowerCase() === optionName.toLowerCase());
  if (!option) {
    throw new CustomError(`this product has no option called ${optionName}`, 404);
  }
  const index = option.values.indexOf(from);
  if (index === -1) {
    throw new CustomError(`this product has no ${option.name} called ${from}`, 404);
  }
  if (to === from) {
    return sendResponse(res, 200, { message: "option value renamed", data: { product } });
  }
  // no merging: two variants would end up with the same options. a case-only change is fine
  if (option.values.some((value, i) => i !== index && value.toLowerCase() === to.toLowerCase())) {
    throw new CustomError(`this product already has a ${option.name} called ${to}`, 409);
  }

  // product first (option value and its photo group together, so the media check holds),
  // then the variants, which are checked against the saved product
  const renameOnProduct = (oldValue, newValue) => {
    option.values = option.values.map((value) => (value === oldValue ? newValue : value));
    if (option.name !== product.photoOption) return;
    for (const group of product.media) {
      if (group.optionValue === oldValue) group.optionValue = newValue;
    }
  };
  renameOnProduct(from, to);
  await product.save();

  // save() one by one, not updateMany: the variant check runs again and optionKey is rebuilt
  const variants = await Variant.find({
    product: product._id,
    optionValues: { $elemMatch: { name: option.name, value: from } },
  });
  const renamed = [];
  try {
    for (const variant of variants) {
      variant.optionValues = variant.optionValues.map((item) =>
        item.name === option.name && item.value === from ? { name: item.name, value: to } : item
      );
      await variant.save();
      renamed.push(variant);
    }
  } catch (error) {
    // put the old name back everywhere, so nothing is left half renamed
    renameOnProduct(to, from);
    await product.save();
    for (const variant of renamed) {
      variant.optionValues = variant.optionValues.map((item) =>
        item.name === option.name && item.value === to ? { name: item.name, value: from } : item
      );
      await variant.save();
    }
    throw error;
  }

  sendResponse(res, 200, { message: "option value renamed", data: { product } });
});

// draft -> active publishes it, archived hides it again
exports.updateProductStatus = asyncHandler(async (req, res) => {
  const { status } = validateProduct("productStatus", req.body);
  const product = await findManagedProduct(req.user, req.params.id);

  if (status === "active") {
    await ensureCanBeActive(product);
  }

  product.status = status;
  await product.save();
  sendResponse(res, 200, { message: `product is now ${status}`, data: { product } });
});

// deletes the product with its variants, reviews and images (orders keep their own copy)
exports.deleteProduct = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);

  await removeProducts([product._id]);

  sendResponse(res, 200, { message: "product deleted" });
});

// =========================== IMAGES ====================================

// the limit is for the whole product, all option groups together
const ensureRoomForImages = (media, adding) => {
  const current = imageCount(media);
  if (current + adding > IMAGE_LIMITS.MAX_PER_PRODUCT) {
    const left = IMAGE_LIMITS.MAX_PER_PRODUCT - current;
    throw new CustomError(
      `a product can have at most ${IMAGE_LIMITS.MAX_PER_PRODUCT} images, ` +
        (left > 0 ? `you can add ${left} more` : "delete one to add another"),
      400
    );
  }
};

// adds images to the optionValue group (creating it if needed) in one atomic update that only
// matches while the product still has room for them, so two uploads at the same moment can't
// both get past the limit. returns the updated product, or null if it had no room (or is gone).
// values are wrapped in $literal so text from the request is never read as a field path
const pushImages = (productId, optionValue, images) => {
  const value = { $literal: optionValue };
  const added = { $literal: images };
  const count = { $sum: { $map: { input: "$media", as: "group", in: { $size: "$$group.images" } } } };

  return Product.findOneAndUpdate(
    { _id: productId, $expr: { $lte: [{ $add: [count, images.length] }, IMAGE_LIMITS.MAX_PER_PRODUCT] } },
    [
      {
        $set: {
          media: {
            $cond: [
              { $in: [value, "$media.optionValue"] },
              {
                $map: {
                  input: "$media",
                  as: "group",
                  in: {
                    $cond: [
                      { $eq: ["$$group.optionValue", value] },
                      { $mergeObjects: ["$$group", { images: { $concatArrays: ["$$group.images", added] } }] },
                      "$$group",
                    ],
                  },
                },
              },
              { $concatArrays: ["$media", [{ optionValue: value, images: added }]] },
            ],
          },
          updatedAt: "$$NOW",
        },
      },
    ],
    { new: true, projection: { media: 1 } }
  ).lean();
};

// adds images to a group: optionValue (body) = a value of the product's photo option, e.g. "Red";
// empty = general images of the product
exports.uploadProductImages = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const files = req.files || [];
  const optionValue = req.body.optionValue?.trim() || null;

  if (!files.length) {
    throw new CustomError("select at least one image", 400);
  }

  if (optionValue !== null) {
    const photoOption = product.options.find((option) => option.name === product.photoOption);
    if (!photoOption) {
      throw new CustomError("this product's photos aren't grouped by an option, upload general images", 400);
    }
    if (!photoOption.values.includes(optionValue)) {
      throw new CustomError(`"${optionValue}" is not a ${photoOption.name} value of this product`, 400);
    }
  }

  // quick check before uploading anything; pushImages makes the final, race-free one
  ensureRoomForImages(product.media, files.length);

  const uploaded = await uploadImages(files, imageFolders.product(product._id));

  let updated;
  try {
    updated = await pushImages(product._id, optionValue, uploaded);
  } catch (err) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw err;
  }

  // another upload filled the product in the meantime (or it was deleted): undo ours
  if (!updated) {
    await deleteImages(uploaded.map((image) => image.fileId));
    const latest = await Product.findById(product._id).select("media").lean();
    if (!latest) {
      throw new CustomError("product not found", 404);
    }
    ensureRoomForImages(latest.media, files.length);
    throw new CustomError("the product's images changed at the same time, please try again", 409);
  }

  sendResponse(res, 201, { message: "images uploaded", data: { media: updated.media } });
});

exports.deleteProductImage = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const { fileId } = req.params;

  const group = product.media.find((item) => item.images.some((image) => image.fileId === fileId));
  if (!group) {
    throw new CustomError("image not found", 404);
  }

  if (product.status === "active" && imageCount(product.media) === 1) {
    throw new CustomError("a published product needs at least one image, unpublish it first", 400);
  }

  group.images = group.images.filter((image) => image.fileId !== fileId);
  product.media = product.media.filter((item) => item.images.length);
  await product.save();
  await deleteImages([fileId]);

  sendResponse(res, 200, { message: "image deleted", data: { media: product.media } });
});

// =========================== STATS ====================================

// counts for the dashboard: own products for sellers, everything for admins
exports.getProductStats = asyncHandler(async (req, res) => {
  const scope = managedScope(req.user);

  const [byStatus, [stock]] = await Promise.all([
    Product.aggregate([{ $match: scope }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Variant.aggregate([
      { $match: scope },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          inStock: { $sum: { $cond: [{ $gt: ["$stock", 0] }, 1, 0] } },
          outOfStock: { $sum: { $cond: [{ $eq: ["$stock", 0] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const products = { draft: 0, active: 0, archived: 0 };
  byStatus.forEach(({ _id, count }) => (products[_id] = count));
  products.total = products.draft + products.active + products.archived;

  sendResponse(res, 200, {
    data: { products, variants: { total: stock?.total ?? 0, inStock: stock?.inStock ?? 0, outOfStock: stock?.outOfStock ?? 0 } },
  });
});


// =========================== VARIANT HELPERS ====================================

// a published product must keep at least one active variant
const ensureNotLastActive = async (product, variant) => {
  if (product.status !== "active" || !variant.isActive) return;

  const activeCount = await Variant.countDocuments({ product: product._id, isActive: true });
  if (activeCount <= 1) {
    throw new CustomError("a published product needs at least one active variant, unpublish it first", 400);
  }
};

// =========================== VARIANTS ====================================

exports.createVariant = asyncHandler(async (req, res) => {
  const values = validateVariant("createVariant", req.body);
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
  const values = validateVariant("updateVariant", req.body);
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
  const { stock } = validateVariant("stock", req.body);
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
  const paging = getPagination(req.query);
  const filter = { ...managedScope(req.user), stock: 0 };

  const [variants, total] = await Promise.all([
    Variant.find(filter)
      .populate("product", "name slug status")
      .sort({ updatedAt: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .lean(),
    Variant.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { variants, pagination: pageInfo(paging, total) } });
});

// =========================== ORDERS ====================================

// a paid order this user may manage: 404 if missing, 403 if another seller's
const findManagedOrder = async (user, orderId) => {
  const order = await Order.findOne({ _id: orderId, isPaid: true });
  if (!order) {
    throw new CustomError("order not found", 404);
  }
  if (!isAdmin(user) && !order.seller.equals(user._id)) {
    throw new CustomError("you can only manage your own orders", 403);
  }
  return order;
};

// ========================== ORDERS TO FULFIL ================================
// sellers see their own orders, admins every order; ?status filters
exports.getManagedOrders = asyncHandler(async (req, res) => {
  const paging = getPagination(req.query);
  const filter = { ...managedScope(req.user), isPaid: true };
  if (ORDER_STATUSES.includes(req.query.status)) {
    filter.status = req.query.status;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .select(`${ORDER_LIST_FIELDS} user shippingAddress.city`)
      .populate("user", "name")
      .lean(),
    Order.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { orders, pagination: pageInfo(paging, total) } });
});

exports.getManagedOrder = asyncHandler(async (req, res) => {
  const order = await findManagedOrder(req.user, req.params.id);
  await order.populate("user", "name email");
  sendResponse(res, 200, { data: { order } });
});

// ========================== ORDER COUNTS AND SALES ================================
exports.getOrderStats = asyncHandler(async (req, res) => {
  const scope = managedScope(req.user);
  const match = { ...scope, isPaid: true };
  if (match.seller) match.seller = new mongoose.Types.ObjectId(String(match.seller));

  const groups = await Order.aggregate([
    { $match: match },
    { $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$totalPrice" } } },
  ]);

  const byStatus = Object.fromEntries([...FULFILMENT_STEPS, "cancelled"].map((status) => [status, 0]));
  let totalOrders = 0;
  let sales = 0;
  for (const { _id, count, amount } of groups) {
    byStatus[_id] = count;
    totalOrders += count;
    if (_id !== "cancelled") sales += amount;
  }

  sendResponse(res, 200, { data: { totalOrders, byStatus, sales: roundMoney(sales) } });
});

// ========================== MOVE AN ORDER TO ITS NEXT STEP ================================
// one step at a time: confirmed -> processing -> shipped -> dispatched -> out for delivery -> delivered
exports.updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = validateOrder("orderStatus", req.body);
  const order = await findManagedOrder(req.user, req.params.id);

  const current = FULFILMENT_STEPS.indexOf(order.status);
  const next = FULFILMENT_STEPS.indexOf(status);

  if (order.status === "cancelled") {
    throw new CustomError("this order is cancelled", 400);
  }
  if (next === current) {
    throw new CustomError(`the order is already ${status}`, 400);
  }
  if (next < current) {
    throw new CustomError("an order's status can't go back", 400);
  }
  if (next > current + 1) {
    throw new CustomError(`the order must be ${FULFILMENT_STEPS[next - 1]} first`, 400);
  }

  // conditional on the current status, so two updates at once can't both apply
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status },
    { $set: { status }, $push: { statusHistory: { status, at: new Date() } } },
    { new: true }
  );
  if (!updated) {
    throw new CustomError("this order was just updated, reload it and try again", 409);
  }

  // delivered products can be reviewed by the buyer
  if (status === "delivered") {
    await User.updateOne(
      { _id: order.user },
      { $addToSet: { orderedProducts: { $each: order.items.map((item) => item.product) } } }
    );
  }

  sendResponse(res, 200, { message: `order marked as ${status}`, data: { order: updated } });
});
