// managing existing products, their images and variants. defined once and mounted twice:
// /seller/products (a seller's own products) and /admin/products (every product).
// the controllers scope everything to the signed in user's role
const express = require("express");
const { upload } = require("../utils/upload-images");
const { IMAGE_LIMITS } = require("../utils/image-limits");
const {
  getManagedProducts,
  getManagedProduct,
  updateProduct,
  updateProductStatus,
  renameOptionValue,
  deleteProduct,
  uploadProductImages,
  deleteProductImage,
  getProductStats,
  createVariant,
  getProductVariants,
  updateVariant,
  updateVariantStock,
  deleteVariant,
} = require("../controllers/seller-admin-controller");

const router = express.Router();

// ========================= PRODUCTS ==============================
// ?status=draft|active|archived, ?inStock=false (out of stock), ?q; admins also ?seller=<user id>
router.get("/", getManagedProducts);
router.get("/stats", getProductStats);
router.route("/:id").get(getManagedProduct).patch(updateProduct).delete(deleteProduct);
// publish (active), archive (archived) or back to draft
router.patch("/:id/status", updateProductStatus);
// { option, from, to }: renames an option value on the product, its photos and its variants
router.patch("/:id/options/rename", renameOptionValue);

// ========================= IMAGES ==============================
router.post("/:id/images", upload.array("images", IMAGE_LIMITS.MAX_PER_PRODUCT), uploadProductImages);
router.delete("/:id/images/:fileId", deleteProductImage);

// ========================= VARIANTS ==============================
router.route("/:id/variants").get(getProductVariants).post(createVariant);
router.route("/:id/variants/:variantId").patch(updateVariant).delete(deleteVariant);
router.patch("/:id/variants/:variantId/stock", updateVariantStock);

module.exports = router;
