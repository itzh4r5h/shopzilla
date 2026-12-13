import { redirect } from "react-router";
import { signOut } from "../api/auth";
import { clearSession } from "../router/session";

export const action = async () => {
  await signOut().catch(() => {}); // signed out locally either way
  clearSession();
  return redirect("/");
};
