// deletes products with everything that belongs to them
const { Product } = require("../models/product/product-model");
const { Variant } = require("../models/product/variant-model");
const { Review } = require("../models/product/review-model");
const { deleteImageFolder } = require("./upload-images");

const productImageFolder = (productId) => `${process.env.PRODUCT_PICS_FOLDER}/${productId}`;

// variants, reviews and the image folder go too. carts drop the deleted variants by themselves
// and orders keep their own copies of the items, so both stay valid
const removeProducts = async (productIds) => {
  if (!productIds.length) return;

  await Promise.all([
    Variant.deleteMany({ product: { $in: productIds } }),
    Review.deleteMany({ product: { $in: productIds } }),
  ]);
  await Product.deleteMany({ _id: { $in: productIds } });
  await Promise.all(productIds.map((id) => deleteImageFolder(productImageFolder(id))));
};

module.exports = { removeProducts, productImageFolder };
