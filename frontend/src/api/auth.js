import { get, post, patch } from "./client";

// Auth endpoints. Sign-up does not sign in: a verification link is emailed.
export const signUp = (body) => post("users/signup", body);
export const verifyEmail = (token, password) => post("users/verify-email", { token, password });
export const resendVerification = (email) => post("users/verify-email/resend", { email });
export const signIn = (body) => post("users/signin", body);
export const signOut = () => post("users/signout");
export const forgotPassword = (email) => post("users/password/forgot", { email });
export const resetPassword = (body) => patch("users/password/reset", body);
export const me = () => get("users/me");
// Google sign-in is a full-page navigation, never XHR.
export const googleSignInUrl = "/api/v1/users/auth/google";
