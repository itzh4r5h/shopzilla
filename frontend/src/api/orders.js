import { get, post, del } from "./client";

// api-guide §7
export const placeOrder = (body) => post("orders", body);
export const verifyPayment = (razorpayResponse) => post("payments/verify", razorpayResponse);
export const cancelPayment = (razorpayOrderId) => del(`payments/${razorpayOrderId}`);
export const listOrders = (params) => get("orders", params);
export const getOrder = (id) => get(`orders/${id}`);
