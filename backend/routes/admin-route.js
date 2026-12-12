// every admin url, mounted at /api/v1/admin. adminOnly answers anyone who isn't a signed in admin
// with the same 404 as an unknown url, so these routes don't show up for them
const express = require("express");
const { adminOnly } = require("../middlewares/auth-middleware");
const productManagement = require("./product-management-route");
const { getOutOfStockVariants } = require("../controllers/seller-admin/seller-admin-controller");
const {
  getUsers,
  getTotalNumberOfUsers,
  deleteUser,
  changeUserRole,
  getSellers,
  getSellerEarnings,
  setSellerProductLimit,
  getSellerApplications,
  getSellerApplication,
  reviewSellerApplication,
  getAllCategories,
  createCategory,
  createSubcategory,
  updateCategory,
  deleteCategory,
  getEarnings,
  getSettings,
  updateSettings,
} = require("../controllers/admin/admin-controller");

const router = express.Router();
router.use(adminOnly);

// ========================= USERS ==============================
router.get("/users", getUsers); // ?role=user|seller|admin, ?search
router.get("/users/total", getTotalNumberOfUsers);
router.delete("/users/:id", deleteUser);
router.patch("/users/:id/role", changeUserRole); // { role: "user" | "seller" }

// ========================= SELLERS (by user id) ==============================
router.get("/sellers", getSellers);
router.get("/sellers/:id/earnings", getSellerEarnings); // ?by, ?year, ?month
router.patch("/sellers/:id/product-limit", setSellerProductLimit); // { maxProducts: number | null }

// ========================= SELLER APPLICATIONS (by application id) ==============================
router.get("/seller-applications", getSellerApplications);
router.route("/seller-applications/:id").get(getSellerApplication).patch(reviewSellerApplication);

// ========================= PRODUCTS ==============================
router.use("/products", productManagement);
router.get("/variants/out-of-stock", getOutOfStockVariants);

// ========================= CATEGORIES ==============================
router.route("/categories").get(getAllCategories).post(createCategory);
router.route("/categories/:id").patch(updateCategory).delete(deleteCategory);
router.post("/categories/:id/subcategories", createSubcategory);

// ========================= EARNINGS AND SETTINGS ==============================
router.get("/earnings", getEarnings); // ?by=year|month|day, ?year, ?month
router.route("/settings").get(getSettings).patch(updateSettings); // { maxProductsPerSeller }

module.exports = router;
