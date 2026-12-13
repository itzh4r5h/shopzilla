import { get, post, patch, del } from "./client";

// api-guide §5. Every call returns the whole cart.
export const getCart = () => get("users/cart");
export const addToCart = (variantId, quantity = 1) => post("users/cart/items", { variantId, quantity });
export const setCartQuantity = (variantId, quantity) => patch(`users/cart/items/${variantId}`, { quantity });
export const removeFromCart = (variantId) => del(`users/cart/items/${variantId}`);
export const clearCart = () => del("users/cart");
