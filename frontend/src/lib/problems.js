import { asSentence } from "./format";

/**
 * Turning a failed action (`{ ok: false, message, status }`, from `attempt`) into words for a form
 * (api-guide §1, Status codes). The API's message is human-readable and is shown as it is; these
 * add a title and say what to do next.
 */

/** The form field a 400 validation message is about ("email is required" → "email"), if any. */
export const fieldOf = (result) => {
  if (!result || result.ok || result.status !== 400) return undefined;
  const m = String(result.message).toLowerCase();
  if (m.startsWith("name")) return "name";
  if (m.startsWith("password")) return "password";
  if (m.startsWith("email") || m.includes("valid email")) return "email";
  return undefined;
};

/**
 * A 400's message for the line under its field. The label already names the field, so "name must
 * be at least 3 characters" reads "Must be at least 3 characters." and fits one line on a phone.
 */
export const fieldMessage = (result) =>
  asSentence(String(result.message).replace(/^(name|email|password)\s+(?=must\b|can't\b)/i, ""));

/** Title and detail for the failures every form shares: no connection, too many tries, server trouble. */
export const commonProblem = (result) => {
  if (result.status === 0) return { title: "We can't reach ShopZilla.", body: "Check your connection, then try again." };
  if (result.status === 429) return { title: "Too many tries.", body: asSentence(result.message) };
  if (result.status >= 500) return { title: "Something went wrong on our side.", body: "Try again in a moment." };
  return { title: asSentence(result.message) };
};

/** 125 → "2:05", for "Try again in 2:05" on a button. */
export const formatWait = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
