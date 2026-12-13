import { get, post, patch, del } from "./client";

// api-guide §10. Non-admins get 404 "invalid url" on all of these.
export const listUsers = (params) => get("admin/users", params);
export const totalUsers = () => get("admin/users/total");
export const deleteUser = (id) => del(`admin/users/${id}`);
export const setUserRole = (id, role) => patch(`admin/users/${id}/role`, { role });

export const listSellers = (params) => get("admin/sellers", params);
export const sellerEarningsFor = (id, params) => get(`admin/sellers/${id}/earnings`, params);
export const setProductLimit = (id, maxProducts) => patch(`admin/sellers/${id}/product-limit`, { maxProducts });

export const listApplications = (params) => get("admin/seller-applications", params);
export const getApplication = (id) => get(`admin/seller-applications/${id}`);
export const decideApplication = (id, body) => patch(`admin/seller-applications/${id}`, body);

export const listAdminCategories = () => get("admin/categories");
export const createCategory = (body) => post("admin/categories", body);
export const createSubcategory = (id, body) => post(`admin/categories/${id}/subcategories`, body);
export const updateCategory = (id, body) => patch(`admin/categories/${id}`, body);
export const deleteCategory = (id) => del(`admin/categories/${id}`);

export const platformEarnings = (params) => get("admin/earnings", params);
export const getSettings = () => get("admin/settings");
export const updateSettings = (body) => patch("admin/settings", body);
