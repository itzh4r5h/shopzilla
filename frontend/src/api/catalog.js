import { get } from "./client";

// api-guide §6
export const listCategories = () => get("categories");
export const getCategory = (id) => get(`categories/${id}`);
export const listProducts = (params) => get("products", params);
export const getProductFilters = (params) => get("products/filters", params);
export const getProduct = (slug) => get(`products/${slug}`);
