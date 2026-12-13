import { get, post, patch, del } from "./client";

// api-guide §4. pinCode and mobileNumber are strings; at most 5 addresses.
export const listAddresses = () => get("users/address");
export const addAddress = (body) => post("users/address", body);
export const updateAddress = (id, body) => patch(`users/address/${id}`, body);
export const setDefaultAddress = (id) => patch(`users/address/${id}/default`);
export const deleteAddress = (id) => del(`users/address/${id}`);
