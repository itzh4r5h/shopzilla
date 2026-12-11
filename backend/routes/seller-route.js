const express = require("express");
const { isUserAuthenticated, authorizedRoles } = require("../middlewares/auth-middleware");
const {
  applyForSeller,
  getMySellerProfile,
  getSellerApplications,
  getSellerApplication,
  reviewSellerApplication,
} = require("../controllers/seller/seller-controller");

const router = express.Router();
const admin = [isUserAuthenticated, authorizedRoles("admin")];

// ========================= BECOME A SELLER ==============================
router.post("/sellers/apply", isUserAuthenticated, applyForSeller);
router.get("/sellers/me", isUserAuthenticated, getMySellerProfile);

// ========================= ADMIN -- SELLER APPLICATIONS ==============================
router.get("/admin/sellers", admin, getSellerApplications);
router.route("/admin/sellers/:id").get(admin, getSellerApplication).patch(admin, reviewSellerApplication);

module.exports = router;
