import { productsApi } from "../../api/seller";

/** Seller and admin share these pages; the URL says which API prefix to use. */
export const scopeOf = (request) => (new URL(request.url).pathname.startsWith("/admin") ? "admin" : "seller");
export const apiFor = (request) => productsApi(scopeOf(request));
