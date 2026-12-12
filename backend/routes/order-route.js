const express = require("express");
const { isUserAuthenticated, authorizedRoles } = require("../middlewares/auth-middleware");
const { checkout, getMyOrders, getMyOrder } = require("../controllers/order/order-controller");
const {
  getManagedOrders,
  getManagedOrder,
  getOrderStats,
  updateOrderStatus,
} = require("../controllers/seller-admin/seller-admin-controller");

const router = express.Router();

// sellers manage their own orders, admins every order through the same routes
const manager = [isUserAuthenticated, authorizedRoles("seller", "admin")];

// ========================= BUYER ==============================
router.route("/orders").post(isUserAuthenticated, checkout).get(isUserAuthenticated, getMyOrders);
router.get("/orders/:id", isUserAuthenticated, getMyOrder);

// ========================= SELLER / ADMIN ==============================
router.get("/seller/orders", manager, getManagedOrders);
router.get("/seller/orders/stats", manager, getOrderStats);
router.get("/seller/orders/:id", manager, getManagedOrder);
router.patch("/seller/orders/:id/status", manager, updateOrderStatus);

module.exports = router;
