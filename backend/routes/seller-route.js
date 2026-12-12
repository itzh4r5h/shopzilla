const express = require("express");
const { isUserAuthenticated, authorizedRoles } = require("../middlewares/auth-middleware");
const { applyForSeller, getMySellerProfile, getMyEarnings } = require("../controllers/seller/seller-controller");

const router = express.Router();

// ========================= BECOME A SELLER ==============================
router.post("/sellers/apply", isUserAuthenticated, applyForSeller);
router.get("/sellers/me", isUserAuthenticated, getMySellerProfile);

// ========================= SELLER EARNINGS ==============================
router.get("/seller/earnings", isUserAuthenticated, authorizedRoles("seller"), getMyEarnings); // ?by, ?year, ?month

module.exports = router;
