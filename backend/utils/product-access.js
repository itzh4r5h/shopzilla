// who may manage which products: admins manage every product, sellers only their own
const { Product } = require("../models/product/product-model");
const { Variant } = require("../models/product/variant-model");
const { CustomError } = require("../middlewares/error-middleware");

const isAdmin = (user) => user.role === "admin";

// query filter limited to what this user manages
const managedScope = (user) => (isAdmin(user) ? {} : { seller: user._id });

// the product if this user may manage it: 404 if missing, 403 if another seller's
const findManagedProduct = async (user, productId) => {
  const product = await Product.findById(productId);
  if (!product) {
    throw new CustomError("product not found", 404);
  }
  if (!isAdmin(user) && !product.seller.equals(user._id)) {
    throw new CustomError("you can only manage your own products", 403);
  }
  return product;
};

// the variant of a managed product, 404 if it isn't one of that product's variants
const findManagedVariant = async (user, productId, variantId) => {
  const product = await findManagedProduct(user, productId);
  const variant = await Variant.findOne({ _id: variantId, product: product._id });
  if (!variant) {
    throw new CustomError("variant not found", 404);
  }
  return { product, variant };
};

module.exports = { isAdmin, managedScope, findManagedProduct, findManagedVariant };
