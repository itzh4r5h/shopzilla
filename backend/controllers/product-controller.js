const { Product } = require("../models/product/product-model");
const { Variant } = require("../models/product/variant-model");
const { Category } = require("../models/product/category-model");
const { Seller } = require("../models/seller-model");
const { CustomError } = require("../middlewares/error-middleware");
const asyncHandler = require("../utils/async-handler");
const { sendResponse } = require("../utils/response");
const { getPagination, pageInfo } = require("../utils/pagination");
const { toObjectId } = require("../utils/helpers");
const { toCard, PUBLIC_CARD_FIELDS } = require("../utils/product-media");

// the storefront; managing products is in seller-admin-controller.js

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
 *   spec.Material=Cotton,Polyester    any of these values (one param per spec), on the product or any active variant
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
      const name = key.slice(5);
      const values = parseValues(raw);
      and.push({
        $or: [
          { specs: { $elemMatch: { name, value: { $in: values } } } },
          { variantSpecs: { $elemMatch: { name, values: { $in: values } } } },
        ],
      });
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
  const paging = getPagination(req.query);
  const filter = await listingFilter(req.query);

  // search results are ordered by relevance unless another sort is asked for
  const bySearch = filter.$text && !SORTS[req.query.sort];
  const sort = bySearch ? { score: { $meta: "textScore" } } : SORTS[req.query.sort] || SORTS.newest;
  const projection = bySearch ? { score: { $meta: "textScore" } } : {};

  const [products, total] = await Promise.all([
    Product.find(filter, projection)
      .select(PUBLIC_CARD_FIELDS)
      .sort(sort)
      .skip(paging.skip)
      .limit(paging.limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    data: { products: products.map(({ score, ...product }) => toCard(product)), pagination: pageInfo(paging, total) },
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
        // variant-scope spec values, counted once per product
        variantSpecs: [
          { $unwind: "$variantSpecs" },
          { $unwind: "$variantSpecs.values" },
          { $group: { _id: { name: "$variantSpecs.name", value: "$variantSpecs.values" }, count: { $sum: 1 } } },
        ],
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
      .map((spec) => ({
        name: spec.name,
        type: spec.type,
        unit: spec.unit,
        values: valuesOf(spec.scope === "variant" ? facets.variantSpecs : facets.specs, spec.name),
      }))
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
      .select("optionValues specs sku price mrp stock")
      .sort({ price: 1 })
      .lean(),
    Seller.findOne({ user: product.seller?._id }).select("shopName shopSlug address.city address.state").lean(),
  ]);

  sendResponse(res, 200, { data: { product, variants, shop } });
});
