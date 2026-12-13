// everything only admins can do. what admins share with sellers (products, variants, orders)
// is in seller-admin-controller.js
const { User, USER_ROLES } = require("../models/user-model");
const { Seller, SELLER_STATUSES } = require("../models/seller-model");
const { Product } = require("../models/product/product-model");
const { Variant } = require("../models/product/variant-model");
const { Category } = require("../models/product/category-model");
const { Setting, productLimitOf } = require("../models/setting-model");
const { CustomError } = require("../middlewares/error-middleware");
const asyncHandler = require("../utils/async-handler");
const { sendResponse } = require("../utils/response");
const { getPagination, pageInfo } = require("../utils/pagination");
const { deleteImages } = require("../utils/upload-images");
const { sendNotifications } = require("../utils/send-email");
const { ensureNoOpenOrders, ensureUserCanBeDeleted, removeUserData } = require("../utils/user-removal");
const { earningsHandler, earningsBySeller } = require("../utils/earnings");
const { sellerApplicationDecision } = require("../email-templates/seller-application");
const { validate } = require("../validators/admin-validator");
const { validate: validateCategory } = require("../validators/product/category-validator");
const { validate: validateSeller } = require("../validators/seller-validator");

// =========================== HELPERS ====================================

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// case-insensitive "contains" match for ?search
const containsText = (text) => new RegExp(escapeRegex(text), "i");

const findOr404 = async (query, label) => {
  const doc = await query;
  if (!doc) {
    throw new CustomError(`${label} not found`, 404);
  }
  return doc;
};

const findUser = (id) => findOr404(User.findById(id), "user");

// sellers are addressed by their user id, the id their products and orders point to
const findShop = (userId) => findOr404(Seller.findOne({ user: userId }), "seller");

const findCategory = (id) => findOr404(Category.findById(id), "category");

const notifyDecision = (user, shopName, approved, reason) =>
  sendNotifications([
    {
      to: user.email,
      subject: approved ? "Your ShopZilla shop is approved" : "Your ShopZilla seller application",
      html: sellerApplicationDecision({ name: user.name, shopName, approved, reason }),
    },
  ]);

// a seller needs a shop, which comes from the seller application; this approves it, whatever its status
const grantSelling = async (user, admin) => {
  const shop = await Seller.findOneAndUpdate(
    { user: user._id },
    { $set: { status: "approved", reviewedBy: admin._id, reviewedAt: new Date() }, $unset: { rejectionReason: 1 } },
    { new: true }
  );
  if (!shop) {
    throw new CustomError("this user has no shop yet, they have to apply to become a seller first", 409);
  }

  await User.updateOne({ _id: user._id, role: "user" }, { $set: { role: "seller" } });
  await notifyDecision(user, shop.shopName, true);
};

// back to a normal user: their products are hidden and the shop can apply again later
const revokeSelling = async (user, admin) => {
  await ensureNoOpenOrders(
    { seller: user._id },
    "this seller has orders that aren't delivered yet, change the role once they are"
  );

  await Promise.all([
    Product.updateMany({ seller: user._id, status: "active" }, { $set: { status: "archived" } }),
    Seller.updateOne(
      { user: user._id },
      { $set: { status: "rejected", rejectionReason: "seller access removed by an admin", reviewedBy: admin._id, reviewedAt: new Date() } }
    ),
    User.updateOne({ _id: user._id, role: "seller" }, { $set: { role: "user" } }),
  ]);
};

const photoOptionName = (subcategory) => subcategory.options.find((option) => option.photos)?.name ?? null;

// a subcategory's options/specs may change, but never in a way that breaks products already using them.
// returns the reasons the change isn't allowed (empty = fine)
const findBreakingChanges = async (subcategory, next) => {
  const inUse = (filter) => Product.exists({ subcategory: subcategory._id, ...filter });
  // product-scope specs are stored on the products, variant-scope specs on their variants
  let productIds;
  const specInUse = async (scope, filter) => {
    if (scope !== "variant") return inUse(filter);
    productIds ??= await Product.distinct("_id", { subcategory: subcategory._id });
    return productIds.length && Variant.exists({ product: { $in: productIds }, ...filter });
  };
  const scopeOf = (spec) => spec.scope ?? "product";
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

  // photos are grouped by the photo option, so it can't move while products have grouped photos
  if (next.options && photoOptionName(next) !== photoOptionName(subcategory)) {
    if (await inUse({ media: { $elemMatch: { optionValue: { $ne: null } } } })) {
      problems.push(`the photo option can't change while products have photos grouped by ${photoOptionName(subcategory) ?? "an option"}`);
    }
  }

  if (next.specs) {
    for (const old of subcategory.specs) {
      const updated = next.specs.find((spec) => spec.name === old.name);
      const used = await specInUse(scopeOf(old), { "specs.name": old.name });
      if (!updated) {
        if (used) problems.push(`spec "${old.name}" is used by products`);
        continue;
      }
      if (scopeOf(updated) !== scopeOf(old) && used) {
        problems.push(`spec "${old.name}" can't move between product and variant while products use it`);
      } else if (updated.type !== old.type && used) {
        problems.push(`spec "${old.name}" can't change type while products use it`);
      } else if (updated.type === "select") {
        const outside = { $elemMatch: { name: old.name, value: { $nin: updated.values } } };
        if (await specInUse(scopeOf(old), { specs: outside })) {
          problems.push(`products use ${old.name} values that are no longer allowed`);
        }
      }
    }

    for (const spec of next.specs) {
      const old = subcategory.specs.find((item) => item.name === spec.name);
      const wasRequired = old?.required && scopeOf(old) === scopeOf(spec);
      if (spec.required && !wasRequired && (await specInUse(scopeOf(spec), { "specs.name": { $ne: spec.name } }))) {
        const holders = scopeOf(spec) === "variant" ? "variants" : "products";
        problems.push(`some ${holders} don't have "${spec.name}" yet, so it can't be required`);
      }
    }
  }

  return problems;
};

// =========================== USERS ====================================

// every account, sellers and admins included. ?role=user|seller|admin, ?search (name or email)
exports.getUsers = asyncHandler(async (req, res) => {
  const paging = getPagination(req.query, { defaultLimit: 10 });
  const filter = {};
  if (USER_ROLES.includes(req.query.role)) filter.role = req.query.role;
  if (req.query.search) {
    const pattern = containsText(req.query.search);
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email role profilePic createdAt")
      .sort({ createdAt: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { users, pagination: pageInfo(paging, total) } });
});

exports.getTotalNumberOfUsers = asyncHandler(async (req, res) => {
  const totalUsers = await User.countDocuments();
  sendResponse(res, 200, { data: { totalUsers } });
});

// removes the user's cart, shop, products and reviews; past orders and payments are kept
exports.deleteUser = asyncHandler(async (req, res) => {
  const user = await findUser(req.params.id);
  if (user.role === "admin") {
    throw new CustomError("admin accounts can't be deleted", 403);
  }

  await ensureUserCanBeDeleted(user._id);
  await removeUserData(user._id);
  await user.deleteOne();

  // remove the uploaded profile picture, if any (best effort, the user is already deleted)
  if (user.profilePic?.fileId) {
    await deleteImages([user.profilePic.fileId]);
  }

  sendResponse(res, 200, { message: "user deleted" });
});

// user -> seller (approves their shop) or seller -> user (archives their products)
exports.changeUserRole = asyncHandler(async (req, res) => {
  const { role } = validate("role", req.body);
  const user = await findUser(req.params.id);

  if (user.role === "admin") {
    throw new CustomError("an admin's role can't be changed", 403);
  }
  if (user.role === role) {
    throw new CustomError(`this user is already a ${role}`, 400);
  }

  await (role === "seller" ? grantSelling : revokeSelling)(user, req.user);

  sendResponse(res, 200, {
    message: `${user.name} is now a ${role}`,
    data: { user: { _id: user._id, name: user.name, email: user.email, role } },
  });
});

// =========================== SELLERS ====================================

// approved shops with their owner, product count, product limit and all time earnings. ?search (shop name)
exports.getSellers = asyncHandler(async (req, res) => {
  const paging = getPagination(req.query);
  const filter = { status: "approved" };
  if (req.query.search) filter.shopName = containsText(req.query.search);

  const [shops, total, settings] = await Promise.all([
    Seller.find(filter)
      .select("user shopName shopSlug phone address.city address.state maxProducts createdAt")
      .sort({ createdAt: -1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .populate("user", "name email profilePic")
      .lean(),
    Seller.countDocuments(filter),
    Setting.current(),
  ]);

  const userIds = shops.filter((shop) => shop.user).map((shop) => shop.user._id);
  const [productCounts, earnings] = await Promise.all([
    Product.aggregate([{ $match: { seller: { $in: userIds } } }, { $group: { _id: "$seller", count: { $sum: 1 } } }]),
    earningsBySeller(userIds),
  ]);
  const countOf = new Map(productCounts.map((row) => [String(row._id), row.count]));

  const sellers = shops
    .filter((shop) => shop.user)
    .map((shop) => ({
      ...shop,
      products: countOf.get(String(shop.user._id)) ?? 0,
      productLimit: productLimitOf(shop, settings),
      earnings: earnings.get(String(shop.user._id)),
    }));

  sendResponse(res, 200, { data: { sellers, pagination: pageInfo(paging, total) } });
});

// one seller's sales by year / month / day (same query as /admin/earnings)
exports.getSellerEarnings = earningsHandler(async (req) => {
  const shop = await findShop(req.params.id);
  return { seller: shop.user };
});

// { maxProducts }: a number, or null to use the platform limit again
exports.setSellerProductLimit = asyncHandler(async (req, res) => {
  const { maxProducts } = validate("sellerProductLimit", req.body);
  const shop = await findShop(req.params.id);

  shop.maxProducts = maxProducts;
  await shop.save();

  const productLimit = productLimitOf(shop, await Setting.current());
  sendResponse(res, 200, {
    message: maxProducts === null ? `back to the platform limit of ${productLimit} products` : `product limit set to ${productLimit}`,
    data: { seller: { user: shop.user, shopName: shop.shopName, maxProducts: shop.maxProducts }, productLimit },
  });
});

// =========================== SELLER APPLICATIONS ====================================

// ?status=pending|approved|rejected (default pending), oldest first so nobody waits forever
exports.getSellerApplications = asyncHandler(async (req, res) => {
  const status = req.query.status ?? "pending";
  if (!SELLER_STATUSES.includes(status)) {
    throw new CustomError(`status must be one of ${SELLER_STATUSES.join(", ")}`, 400);
  }

  const paging = getPagination(req.query);
  const [sellers, total] = await Promise.all([
    Seller.find({ status })
      .sort({ createdAt: 1 })
      .skip(paging.skip)
      .limit(paging.limit)
      .populate("user", "name email")
      .lean(),
    Seller.countDocuments({ status }),
  ]);

  sendResponse(res, 200, { data: { sellers, pagination: pageInfo(paging, total) } });
});

exports.getSellerApplication = asyncHandler(async (req, res) => {
  const seller = await findOr404(
    Seller.findById(req.params.id).populate("user", "name email createdAt").populate("reviewedBy", "name").lean(),
    "application"
  );
  sendResponse(res, 200, { data: { seller } });
});

exports.reviewSellerApplication = asyncHandler(async (req, res) => {
  const { status, reason } = validateSeller("decision", req.body);

  const applicant = await Seller.findById(req.params.id).populate("user", "name email role");
  if (!applicant || !applicant.user) {
    throw new CustomError("application not found", 404);
  }

  // only a pending application can be decided, and only once (two admins at the same time)
  const seller = await Seller.findOneAndUpdate(
    { _id: applicant._id, status: "pending" },
    { $set: { status, rejectionReason: reason, reviewedBy: req.user._id, reviewedAt: new Date() } },
    { new: true }
  );
  if (!seller) {
    throw new CustomError(`this application is already ${applicant.status}`, 409);
  }

  const approved = status === "approved";
  if (approved) {
    await User.updateOne({ _id: applicant.user._id, role: "user" }, { $set: { role: "seller" } });
  }
  await notifyDecision(applicant.user, seller.shopName, approved, reason);

  sendResponse(res, 200, { message: approved ? "seller approved" : "application rejected", data: { seller } });
});

// =========================== CATEGORIES ====================================

// every category, including inactive ones
exports.getAllCategories = asyncHandler(async (req, res) => {
  sendResponse(res, 200, { data: { categories: await Category.tree() } });
});

exports.createCategory = asyncHandler(async (req, res) => {
  const values = validateCategory("category", req.body);
  const category = await Category.create(values);
  sendResponse(res, 201, { message: "category created", data: { category } });
});

exports.createSubcategory = asyncHandler(async (req, res) => {
  const values = validateCategory("subcategory", req.body);
  const parent = await findCategory(req.params.id);
  if (parent.parent) {
    throw new CustomError("a subcategory can't have subcategories", 400);
  }

  const category = await Category.create({ ...values, parent: parent._id });
  sendResponse(res, 201, { message: "subcategory created", data: { category } });
});

exports.updateCategory = asyncHandler(async (req, res) => {
  const category = await findCategory(req.params.id);
  const values = validateCategory(category.parent ? "updateSubcategory" : "updateCategory", req.body);

  if (category.parent) {
    const problems = await findBreakingChanges(category, values);
    if (problems.length) {
      throw new CustomError(problems.join(", "), 409);
    }
  }

  const photoOptionBefore = category.parent && photoOptionName(category);
  category.set(values);
  await category.save();
  if (category.parent && photoOptionName(category) !== photoOptionBefore) {
    await Product.syncPhotoOption(category._id, photoOptionName(category));
  }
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

// =========================== EARNINGS ====================================

// the whole platform by year / month / day: commission is the admin's income,
// sellerEarnings what the sellers made. ?by=year|month|day, ?year, ?month
exports.getEarnings = earningsHandler(() => ({}));

// =========================== SETTINGS ====================================

exports.getSettings = asyncHandler(async (req, res) => {
  sendResponse(res, 200, { data: { settings: await Setting.current() } });
});

// { maxProductsPerSeller }: the product limit of every seller without their own
exports.updateSettings = asyncHandler(async (req, res) => {
  const values = validate("settings", req.body);
  const settings = await Setting.change(values);
  sendResponse(res, 200, { message: "settings updated", data: { settings } });
});
