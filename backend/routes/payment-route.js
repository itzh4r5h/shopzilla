const express = require("express");
const { isUserAuthenticated } = require("../middlewares/auth-middleware");
const { verifyPayment, cancelPayment } = require("../controllers/payment/payment-controller");

const router = express.Router();

router.post("/payments/verify", isUserAuthenticated, verifyPayment);
router.delete("/payments/:razorpayOrderId", isUserAuthenticated, cancelPayment);

module.exports = router;
