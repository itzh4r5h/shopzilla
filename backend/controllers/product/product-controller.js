const mongoose = require("mongoose");
const { Product } = require("../../models/product/product-model");
const { Variant } = require("../../models/product/variant-model");
const { Review } = require("../../models/product/review-model");
const { Category } = require("../../models/product/category-model");
const { Seller } = require("../../models/seller-model");
const { CustomError } = require("../../middlewares/error-middleware");
const asyncHandler = require("../../utils/async-handler");
const { sendResponse } = require("../../utils/response");
const { getPagination, pageInfo } = require("../../utils/pagination");
const { isAdmin, managedScope, findManagedProduct } = require("../../utils/product-access");
const { uploadImages, deleteImages, deleteImageFolder } = require("../../utils/upload-images");
const { validate } = require("../../validators/product/product-validator");
const { coverImage } = require("../../utils/product-media");

const MAX_IMAGES = Number(process.env.PRODUCT_MAX_IMAGES) || 8; // per image group
const imageFolder = (productId) => `${process.env.PRODUCT_PICS_FOLDER}/${productId}`;

// =========================== HELPERS ====================================

// product card for lists: no description, specs or full media
const toCard = ({ media, ...product }) => ({ ...product, image: coverImage(media) });

const PUBLIC_CARD_FIELDS = "name slug brand priceRange inStock rating media createdAt";
const CARD_FIELDS = `${PUBLIC_CARD_FIELDS} status seller`; // sellers and admins also see these

// query string id -> ObjectId, 400 if it isn't a valid id
const toObjectId = (value, label) => {
  if (!mongoose.isValidObjectId(value)) {
    throw new CustomError(`invalid ${label}`, 400);
  }
  return new mongoose.Types.ObjectId(String(value));
};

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

// =========================== SELLER / ADMIN ====================================

exports.createProduct = asyncHandler(async (req, res) => {
  const values = validate("createProduct", req.body);
  const product = await Product.create({ ...values, seller: req.user._id });
  sendResponse(res, 201, { message: "product created as draft", data: { product } });
});

// sellers see their own products, admins see every product (optionally ?seller=<id>)
exports.getManagedProducts = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query);
  const filter = managedScope(req.user);
  if (isAdmin(req.user) && req.query.seller) filter.seller = req.query.seller;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.$text = { $search: String(req.query.q) };

  const [products, total] = await Promise.all([
    Product.find(filter).select(CARD_FIELDS).sort({ updatedAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
    Product.countDocuments(filter),
  ]);

  sendResponse(res, 200, { data: { products: products.map(toCard), ...pageInfo(pagination, total) } });
});

// full product with all its variants, including inactive ones
exports.getManagedProduct = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const variants = await Variant.find({ product: product._id }).sort({ createdAt: 1 }).lean();
  sendResponse(res, 200, { data: { product, variants } });
});

exports.updateProduct = asyncHandler(async (req, res) => {
  const values = validate("updateProduct", req.body);
  const product = await findManagedProduct(req.user, req.params.id);

  if (values.options) {
    await ensureOptionsFitVariants(product, values.options);
  }

  product.set(values);
  await product.save();
  sendResponse(res, 200, { message: "product updated", data: { product } });
});

// draft -> active publishes it, archived hides it again
exports.updateProductStatus = asyncHandler(async (req, res) => {
  const { status } = validate("productStatus", req.body);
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

  await Promise.all([Variant.deleteMany({ product: product._id }), Review.deleteMany({ product: product._id })]);
  await product.deleteOne();
  await deleteImageFolder(imageFolder(product._id));

  sendResponse(res, 200, { message: "product deleted" });
});

// =========================== IMAGES ====================================

// adds images to a group: ?optionValue (body) = a value of the first option, e.g. "Red";
// empty = general images of the product
exports.uploadProductImages = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const files = req.files || [];
  const optionValue = req.body.optionValue?.trim() || null;

  if (!files.length) {
    throw new CustomError("select at least one image", 400);
  }

  const firstOption = product.options[0];
  if (optionValue !== null && !firstOption?.values.includes(optionValue)) {
    throw new CustomError(`"${optionValue}" is not a ${firstOption?.name ?? "option"} value of this product`, 400);
  }

  let group = product.media.find((item) => item.optionValue === optionValue);
  if ((group?.images.length ?? 0) + files.length > MAX_IMAGES) {
    throw new CustomError(`up to ${MAX_IMAGES} images per ${optionValue ?? "product"}`, 400);
  }

  const uploaded = await uploadImages(files, imageFolder(product._id));

  if (!group) {
    product.media.push({ optionValue, images: [] });
    group = product.media[product.media.length - 1];
  }
  group.images.push(...uploaded);

  try {
    await product.save();
  } catch (err) {
    await deleteImages(uploaded.map((image) => image.fileId));
    throw err;
  }

  sendResponse(res, 201, { message: "images uploaded", data: { media: product.media } });
});

exports.deleteProductImage = asyncHandler(async (req, res) => {
  const product = await findManagedProduct(req.user, req.params.id);
  const { fileId } = req.params;

  const group = product.media.find((item) => item.images.some((image) => image.fileId === fileId));
  if (!group) {
    throw new CustomError("image not found", 404);
  }

  const imageCount = product.media.reduce((count, item) => count + item.images.length, 0);
  if (product.status === "active" && imageCount === 1) {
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

// =========================== PUBLIC ====================================

const SORTS = {
  price_asc: { "priceRange.min": 1 },
  price_desc: { "priceRange.max": -1 },
  rating: { "rating.average": -1, "rating.count": -1 },
  newest: { createdAt: -1 },
};

// "Cotton,8,true" -> ["Cotton", 8, true]: specs are stored typed, so match both forms
const parseValues = (raw) =>
  String(raw)
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .flatMap((value) => {
      if (value === "true" || value === "false") return [value, value === "true"];
      return value !== "" && !Number.isNaN(Number(value)) ? [value, Number(value)] : [value];
    });

// filters shared by the listing and its filter options: only active products, search, category
const baseFilter = (query) => {
  const filter = { status: "active" };
  if (query.q) filter.$text = { $search: String(query.q) };
  if (query.category) filter.category = toObjectId(query.category, "category");
  if (query.subcategory) filter.subcategory = toObjectId(query.subcategory, "subcategory");
  return filter;
};

/**
 * listing filter from the query string:
 *   q, category, subcategory          search and category (ids)
 *   brand=Nike,Puma                   any of these brands
 *   minPrice, maxPrice                price range overlaps
 *   inStock=true                      only products with stock
 *   rating=4                          average rating at least 4
 *   spec.Material=Cotton,Polyester    any of these values (one param per spec)
 *   option.Size=M,L                   has an in-stock variant with these values (all option params on the same variant)
 */
const listingFilter = async (query) => {
  const filter = baseFilter(query);
  const and = [];

  if (query.brand) filter.brand = { $in: String(query.brand).split(",").map((brand) => brand.trim()) };
  if (query.minPrice) filter["priceRange.max"] = { $gte: Number(query.minPrice) || 0 };
  if (query.maxPrice) filter["priceRange.min"] = { $lte: Number(query.maxPrice) || 0 };
  if (query.inStock === "true") filter.inStock = true;
  if (query.rating) filter["rating.average"] = { $gte: Number(query.rating) || 0 };

  const optionMatches = [];
  for (const [key, raw] of Object.entries(query)) {
    if (key.startsWith("spec.")) {
      and.push({ specs: { $elemMatch: { name: key.slice(5), value: { $in: parseValues(raw) } } } });
    }
    if (key.startsWith("option.")) {
      const values = String(raw).split(",").map((value) => value.trim());
      optionMatches.push({ optionValues: { $elemMatch: { name: key.slice(7), value: { $in: values } } } });
    }
  }

  if (optionMatches.length) {
    const productIds = await Variant.distinct("product", { isActive: true, stock: { $gt: 0 }, $and: optionMatches });
    and.push({ _id: { $in: productIds } });
  }

  if (and.length) filter.$and = and;
  return filter;
};

exports.getProducts = asyncHandler(async (req, res) => {
  const pagination = getPagination(req.query);
  const filter = await listingFilter(req.query);

  // search results are ordered by relevance unless another sort is asked for
  const bySearch = filter.$text && !SORTS[req.query.sort];
  const sort = bySearch ? { score: { $meta: "textScore" } } : SORTS[req.query.sort] || SORTS.newest;
  const projection = bySearch ? { score: { $meta: "textScore" } } : {};

  const [products, total] = await Promise.all([
    Product.find(filter, projection)
      .select(PUBLIC_CARD_FIELDS)
      .sort(sort)
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    data: { products: products.map(({ score, ...product }) => toCard(product)), ...pageInfo(pagination, total) },
  });
});

// filter options for a listing (same q / category / subcategory as /products):
// brands and price range always; spec and option values when a subcategory is given
exports.getProductFilters = asyncHandler(async (req, res) => {
  const filter = baseFilter(req.query);

  const [facets] = await Product.aggregate([
    { $match: filter },
    {
      $facet: {
        brands: [{ $group: { _id: "$brand", count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }, { $limit: 50 }],
        price: [{ $group: { _id: null, min: { $min: "$priceRange.min" }, max: { $max: "$priceRange.max" } } }],
        specs: [{ $unwind: "$specs" }, { $group: { _id: { name: "$specs.name", value: "$specs.value" }, count: { $sum: 1 } } }],
        options: [
          { $unwind: "$options" },
          { $unwind: "$options.values" },
          { $group: { _id: { name: "$options.name", value: "$options.values" }, count: { $sum: 1 } } },
        ],
      },
    },
  ]);

  const result = {
    brands: facets.brands.map(({ _id, count }) => ({ value: _id, count })),
    price: { min: facets.price[0]?.min ?? null, max: facets.price[0]?.max ?? null },
    specs: [],
    options: [],
  };

  // spec and option filters only make sense inside one subcategory, which defines them
  const subcategory = filter.subcategory && (await Category.findById(filter.subcategory).lean());
  if (subcategory) {
    const valuesOf = (rows, name) =>
      rows
        .filter(({ _id }) => _id.name === name)
        .map(({ _id, count }) => ({ value: _id.value, count }))
        .sort((a, b) => String(a.value).localeCompare(String(b.value), undefined, { numeric: true }));

    result.specs = subcategory.specs
      .filter((spec) => spec.filterable)
      .map((spec) => ({ name: spec.name, type: spec.type, unit: spec.unit, values: valuesOf(facets.specs, spec.name) }))
      .filter((spec) => spec.values.length);

    result.options = subcategory.options
      .map((option) => {
        // keep the category's order for values like sizes (S, M, L, XL)
        const values = valuesOf(facets.options, option.name);
        if (option.values.length) values.sort((a, b) => option.values.indexOf(a.value) - option.values.indexOf(b.value));
        return { name: option.name, values };
      })
      .filter((option) => option.values.length);
  }

  sendResponse(res, 200, { data: { filters: result } });
});

// product page: the product with its active variants
exports.getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, status: "active" })
    .populate("category", "name slug")
    .populate("subcategory", "name slug specs")
    .populate("seller", "name")
    .lean();

  if (!product) {
    throw new CustomError("product not found", 404);
  }

  const [variants, shop] = await Promise.all([
    Variant.find({ product: product._id, isActive: true })
      .select("optionValues sku price mrp stock")
      .sort({ price: 1 })
      .lean(),
    Seller.findOne({ user: product.seller?._id }).select("shopName shopSlug address.city address.state").lean(),
  ]);

  sendResponse(res, 200, { data: { product, variants, shop } });
});
