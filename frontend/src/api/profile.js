import { post, patch, del } from "./client";

// api-guide §3
export const updateName = (name) => patch("users/name", { name });
export const requestEmailChange = (newEmail) => post("users/email/change", { newEmail });
export const confirmEmailChange = (otp) => patch("users/email", { otp });
export const cancelEmailChange = () => del("users/email/change");
export const updateProfilePic = (file) => {
  const form = new FormData();
  form.append("image", file);
  return patch("users/profile-pic", form);
};
export const changePassword = (oldPassword, newPassword) => patch("users/password", { oldPassword, newPassword });
export const createPassword = (newPassword) => patch("users/password/new", { newPassword });
