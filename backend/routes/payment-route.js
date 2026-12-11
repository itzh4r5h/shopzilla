const express = require("express");
const { isUserAuthenticated, authorizedRoles } = require("../middlewares/auth-middleware");
const {
  verifyPayment,
  cancelPayment,
  getTotalRevenue,
  getYears,
  getMonthlyRevenueByYear,
} = require("../controllers/payment/payment-controller");

const router = express.Router();
const admin = [isUserAuthenticated, authorizedRoles("admin")];

router.post("/payments/verify", isUserAuthenticated, verifyPayment);
router.get("/payments/years", admin, getYears);
router.get("/payments/revenue/:year", admin, getTotalRevenue);
router.get("/payments/revenue/monthly/:year", admin, getMonthlyRevenueByYear);
router.delete("/payments/:razorpayOrderId", isUserAuthenticated, cancelPayment);

module.exports = router;
