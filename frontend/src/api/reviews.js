import { get, patch, del } from "./client";

// api-guide §6, Reviews. `productId` is the id, not the slug.
export const listReviews = (productId, params) => get(`products/${productId}/reviews`, params);
export const getMyReview = (productId) => get(`products/${productId}/reviews/me`);
export const saveReview = (productId, body) => patch(`products/${productId}/reviews`, body);
export const deleteReview = (productId) => del(`products/${productId}/reviews`);
export const getOrderReviews = (orderId) => get(`products/reviews/${orderId}`);
