const express = require("express");
const { isUserAuthenticated, authorizedRoles } = require("../middlewares/auth-middleware");
const productManagement = require("./product-management-route");
const { getCategoryTree, getCategory } = require("../controllers/category-controller");
const { getProducts, getProductFilters, getProductBySlug } = require("../controllers/product-controller");
const { createProduct, getOutOfStockVariants } = require("../controllers/seller-admin-controller");
const {
  getProductReviews,
  getMyReview,
  upsertReview,
  deleteReview,
  getReviewsOfOrderedProducts,
} = require("../controllers/review-controller");

const router = express.Router();

// sellers manage their own products, admins manage every product through the same routes
const manager = [isUserAuthenticated, authorizedRoles("seller", "admin")];

// ========================= CATEGORIES ==============================
router.get("/categories", getCategoryTree);
router.get("/categories/:id", getCategory);

// ========================= PRODUCTS (public) ==============================
router.get("/products", getProducts);
router.get("/products/filters", getProductFilters);

// ========================= PRODUCT REVIEWS ==============================
router
  .route("/products/:id/reviews")
  .get(getProductReviews)
  .patch(isUserAuthenticated, upsertReview)
  .delete(isUserAuthenticated, deleteReview);
router.get("/products/:id/reviews/me", isUserAuthenticated, getMyReview);
router.get("/products/reviews/:orderId", isUserAuthenticated, getReviewsOfOrderedProducts);

router.get("/products/:slug", getProductBySlug);

// ========================= PRODUCTS AND VARIANTS (seller / admin) ==============================
// only sellers create products (limited by their product limit); admins can only edit and delete them
router.post("/seller/products", isUserAuthenticated, authorizedRoles("seller"), createProduct);
router.use("/seller/products", manager, productManagement);
router.get("/seller/variants/out-of-stock", manager, getOutOfStockVariants);

module.exports = router;
