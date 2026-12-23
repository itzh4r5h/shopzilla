import { get, post, patch, del } from "./client";

// api-guide §8 (applying) and §9 (seller dashboard).
export const applyAsSeller = (body) => post("sellers/apply", body);
export const getMyShop = () => get("sellers/me");

/**
 * The product, image and variant endpoints are the same for a seller
 * (`seller/...`) and an admin (`admin/...`, no create). `scope` picks the prefix.
 */
export const productsApi = (scope = "seller") => ({
  list: (params) => get(`${scope}/products`, params),
  stats: () => get(`${scope}/products/stats`),
  get: (id) => get(`${scope}/products/${id}`),
  create: (body) => post(`${scope}/products`, body),
  update: (id, body) => patch(`${scope}/products/${id}`, body),
  setStatus: (id, status) => patch(`${scope}/products/${id}/status`, { status }),
  remove: (id) => del(`${scope}/products/${id}`),
  uploadImages: (id, files, optionValue) => {
    const form = new FormData();
    for (const f of files) form.append("images", f);
    if (optionValue) form.append("optionValue", optionValue);
    return post(`${scope}/products/${id}/images`, form);
  },
  deleteImage: (id, fileId) => del(`${scope}/products/${id}/images/${fileId}`),
  // Renames one value of an option (a colour) on the product, its photo groups and its variants at once.
  renameOption: (id, body) => patch(`${scope}/products/${id}/options/rename`, body),
  addVariant: (id, body) => post(`${scope}/products/${id}/variants`, body),
  updateVariant: (id, variantId, body) => patch(`${scope}/products/${id}/variants/${variantId}`, body),
  setStock: (id, variantId, stock) => patch(`${scope}/products/${id}/variants/${variantId}/stock`, { stock }),
  deleteVariant: (id, variantId) => del(`${scope}/products/${id}/variants/${variantId}`),
  outOfStock: (params) => get(`${scope}/variants/out-of-stock`, params),
});

export const listSellerOrders = (params) => get("seller/orders", params);
export const sellerOrderStats = () => get("seller/orders/stats");
export const getSellerOrder = (id) => get(`seller/orders/${id}`);
export const advanceSellerOrder = (id, status) => patch(`seller/orders/${id}/status`, { status });
export const sellerEarnings = (params) => get("seller/earnings", params);
