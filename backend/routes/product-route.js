const express = require("express");
const { isUserAuthenticated, authorizedRoles } = require("../middlewares/auth-middleware");
const { upload } = require("../utils/upload-images");
const {
  getCategoryTree,
  getCategory,
  getAllCategories,
  createCategory,
  createSubcategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/product/category-controller");
const {
  createProduct,
  getManagedProducts,
  getManagedProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
  uploadProductImages,
  deleteProductImage,
  getProductStats,
  getProducts,
  getProductFilters,
  getProductBySlug,
} = require("../controllers/product/product-controller");
const {
  createVariant,
  getProductVariants,
  updateVariant,
  updateVariantStock,
  deleteVariant,
  getOutOfStockVariants,
} = require("../controllers/product/variant-controller");
const {
  createOrUpdateProductReview,
  deleteProductReview,
  getAllReviewsAndRatingsOfAProduct,
  getRatingsOfAProduct,
  getReviewsOfOrderedProducts,
} = require("../controllers/product/review-controller");

const router = express.Router();

const MAX_IMAGES = Number(process.env.PRODUCT_MAX_IMAGES) || 8;

// sellers manage their own products, admins manage every product through the same routes
const manager = [isUserAuthenticated, authorizedRoles("seller", "admin")];
const admin = [isUserAuthenticated, authorizedRoles("admin")];

// ========================= CATEGORIES ==============================
router.get("/categories", getCategoryTree);
router.get("/categories/:id", getCategory);

router.route("/admin/categories").get(admin, getAllCategories).post(admin, createCategory);
router.route("/admin/categories/:id").patch(admin, updateCategory).delete(admin, deleteCategory);
router.post("/admin/categories/:id/subcategories", admin, createSubcategory);

// ========================= PRODUCTS (public) ==============================
router.get("/products", getProducts);
router.get("/products/filters", getProductFilters);

// ========================= PRODUCT REVIEWS (reworked in phase 3) ==============================
router
  .route("/products/:id/reviews")
  .patch(isUserAuthenticated, createOrUpdateProductReview)
  .get(getAllReviewsAndRatingsOfAProduct)
  .delete(isUserAuthenticated, deleteProductReview);
router.get("/products/:id/ratings", getRatingsOfAProduct);
router.get("/products/reviews/:orderId", isUserAuthenticated, getReviewsOfOrderedProducts);

router.get("/products/:slug", getProductBySlug);

// ========================= PRODUCTS (seller / admin) ==============================
router.get("/seller/products/stats", manager, getProductStats);
router.get("/seller/variants/out-of-stock", manager, getOutOfStockVariants);

router.route("/seller/products").get(manager, getManagedProducts).post(manager, createProduct);
router
  .route("/seller/products/:id")
  .get(manager, getManagedProduct)
  .patch(manager, updateProduct)
  .delete(manager, deleteProduct);
router.patch("/seller/products/:id/status", manager, updateProductStatus);

router.post("/seller/products/:id/images", manager, upload.array("images", MAX_IMAGES), uploadProductImages);
router.delete("/seller/products/:id/images/:fileId", manager, deleteProductImage);

// ========================= VARIANTS (seller / admin) ==============================
router.route("/seller/products/:id/variants").get(manager, getProductVariants).post(manager, createVariant);
router
  .route("/seller/products/:id/variants/:variantId")
  .patch(manager, updateVariant)
  .delete(manager, deleteVariant);
router.patch("/seller/products/:id/variants/:variantId/stock", manager, updateVariantStock);

module.exports = router;
