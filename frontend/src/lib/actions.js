import { redirect } from "react-router";
import { ApiError } from "../api/client";
import { clearSession } from "../router/session";

/**
 * Reads a submission as a plain object, whether it was sent as a form,
 * as multipart (files stay File objects) or as JSON.
 */
export const readBody = async (request) => {
  const type = request.headers.get("Content-Type") ?? "";
  if (type.includes("application/json")) return request.json();
  const form = await request.formData();
  const out = {};
  for (const [k, v] of form.entries()) {
    if (k in out) out[k] = [].concat(out[k], v);
    else out[k] = v;
  }
  return out;
};

const signInRedirect = (request) => {
  const url = new URL(request.url);
  return redirect(`/signin?next=${encodeURIComponent(url.pathname + url.search)}`);
};

/**
 * Runs one API write and turns the outcome into what an action returns:
 * `{ ok: true, message, data }` or `{ ok: false, message, status, retryAfter }`.
 * A 401 means the session ended: forget it and send the user to sign in. Except with
 * `checksCredentials` (sign-in), where a 401 is a wrong email or password and goes back to the form.
 */
export const attempt = async (request, fn, { checksCredentials = false } = {}) => {
  try {
    const { data, message } = await fn();
    return { ok: true, message, data };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && !checksCredentials) {
      clearSession();
      throw signInRedirect(request);
    }
    if (e instanceof ApiError) return { ok: false, message: e.message, status: e.status, retryAfter: e.retryAfter };
    throw e;
  }
};

/** For loaders: a 401 sends the user to sign in, anything else goes to the error boundary. */
export const load = async (request, promise) => {
  try {
    return await promise;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      clearSession();
      throw signInRedirect(request);
    }
    throw e;
  }
};

/** Same as `load` but for streamed values: unwraps `data` and keeps 401 handling. */
export const stream = (promise) => promise.then((r) => r.data);

export const unknownIntent = (intent) => ({ ok: false, message: `Unknown action "${intent}".` });
