import { redirect } from "react-router";
import { toast } from "react-toastify";
import { signOut } from "../api/auth";
import { ApiError } from "../api/client";
import { commonProblem } from "../lib/problems";
import { clearSession } from "../router/session";

/**
 * Signs out (api-guide §2, POST /users/signout clears the cookie) and says so. If the request fails
 * the cookie is still set, so the user is still signed in: say that instead of pretending, and stay
 * on the page. A 401 means the session had already ended, which is signed out too.
 */
export const action = async () => {
  try {
    await signOut();
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 401)) {
      const { title, body } = commonProblem({ status: e.status ?? 0, message: e.message });
      toast.error(`You are still signed in. ${body ?? title}`);
      return { ok: false };
    }
  }
  clearSession();
  toast.success("You signed out.");
  return redirect("/");
};
