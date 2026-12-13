import { redirect, data } from "react-router";
import { userContext } from "./context";
import { getSession } from "./session";

/** Root middleware: puts the signed-in user (or null) in the router context. */
export const session = async ({ context }) => {
  const s = await getSession();
  context.set(userContext, s?.user ?? null);
};

const signInUrl = (request) => {
  const url = new URL(request.url);
  return `/signin?next=${encodeURIComponent(url.pathname + url.search)}`;
};

/** Signed-in only. Signed-out visitors go to sign-in and come back after. */
export const requireUser = ({ request, context }) => {
  if (!context.get(userContext)) throw redirect(signInUrl(request));
};

/**
 * Role gate. Like the API, it answers 404 rather than 403, so the areas
 * stay invisible to anyone without the role.
 */
export const requireRole =
  (...roles) =>
  ({ request, context }) => {
    const user = context.get(userContext);
    if (!user) throw redirect(signInUrl(request));
    if (!roles.includes(user.role)) throw data("This page doesn't exist.", { status: 404 });
  };

/** Sign-in and sign-up pages: a signed-in user goes where they were heading. */
export const guestOnly = ({ request, context }) => {
  if (context.get(userContext)) {
    const next = new URL(request.url).searchParams.get("next");
    throw redirect(next?.startsWith("/") ? next : "/");
  }
};
