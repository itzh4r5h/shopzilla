// managing existing products, their images and variants. defined once and mounted twice:
// /seller/products (a seller's own products) and /admin/products (every product).
// the controllers scope everything to the signed in user's role
const express = require("express");
const { upload } = require("../utils/upload-images");
const {
  getManagedProducts,
  getManagedProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
  uploadProductImages,
  deleteProductImage,
  getProductStats,
  createVariant,
  getProductVariants,
  updateVariant,
  updateVariantStock,
  deleteVariant,
} = require("../controllers/seller-admin/seller-admin-controller");

const router = express.Router();

const MAX_IMAGES = Number(process.env.PRODUCT_MAX_IMAGES) || 8;

// ========================= PRODUCTS ==============================
// ?status=draft|active|archived, ?inStock=false (out of stock), ?q; admins also ?seller=<user id>
router.get("/", getManagedProducts);
router.get("/stats", getProductStats);
router.route("/:id").get(getManagedProduct).patch(updateProduct).delete(deleteProduct);
// publish (active), archive (archived) or back to draft
router.patch("/:id/status", updateProductStatus);

// ========================= IMAGES ==============================
router.post("/:id/images", upload.array("images", MAX_IMAGES), uploadProductImages);
router.delete("/:id/images/:fileId", deleteProductImage);

// ========================= VARIANTS ==============================
router.route("/:id/variants").get(getProductVariants).post(createVariant);
router.route("/:id/variants/:variantId").patch(updateVariant).delete(deleteVariant);
router.patch("/:id/variants/:variantId/stock", updateVariantStock);

module.exports = router;
