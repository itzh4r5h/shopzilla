// Formatting shared by every page. Money is rupees (api-guide §1).
const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export const formatINR = (n = 0) => `₹${inr.format(n ?? 0)}`;
const short = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
/** Rupees in a few characters for chart axes: ₹12.5K, ₹1.5L. */
export const formatINRShort = (n = 0) => `₹${short.format(n ?? 0)}`;
/**
 * A 10-digit Indian mobile number in two groups of five: 98765 43210. Anything else is left as it is.
 * The API sends a saved address's number as a Number (user model), so it is read as text first.
 */
export const formatPhone = (n) => {
  const s = String(n ?? "");
  return /^\d{10}$/.test(s) ? `${s.slice(0, 5)} ${s.slice(5)}` : s;
};
export const formatPriceRange = (range) =>
  !range ? "" : range.min === range.max ? formatINR(range.min) : `${formatINR(range.min)} – ${formatINR(range.max)}`;

export const formatDate = (iso, withTime = false) => {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
};

/** "Pink / M" from a variant's optionValues. */
export const optionText = (optionValues = []) => optionValues.map((o) => o.value).join(" / ");

export const ORDER_STATUSES = ["confirmed", "processing", "shipped", "dispatched", "out for delivery", "delivered"];
export const nextStatus = (status) => ORDER_STATUSES[ORDER_STATUSES.indexOf(status) + 1] ?? null;

// Order status -> .tag modifier (DESIGN.md, Badge and tag).
const STATUS_TAGS = {
  pending: "tag--neutral",
  confirmed: "tag--info",
  processing: "tag--warning",
  shipped: "",
  dispatched: "",
  "out for delivery": "",
  delivered: "tag--success",
  cancelled: "tag--danger",
  approved: "tag--success",
  rejected: "tag--danger",
  active: "tag--success",
  draft: "tag--neutral",
  archived: "tag--warning",
};
export const statusTag = (status = "") => STATUS_TAGS[String(status).toLowerCase()] ?? "tag--neutral";

/** A design token's live value, for canvas libraries such as Chart.js. */
export const cssVar = (name) =>
  typeof document === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 125 → "02min 05s" (resend and OTP countdowns). */
export const formatTime = (secs) => `${String(Math.floor(secs / 60)).padStart(2, "0")}min ${String(secs % 60).padStart(2, "0")}s`;

/** "out for delivery" → "Out for delivery". (CSS ::first-letter skips inline-flex chips and tags.) */
export const sentence = (s = "") => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** An API message ("invalid otp, 4 attempts left") as a sentence: "Invalid otp, 4 attempts left." */
export const asSentence = (s = "") => {
  const t = sentence(String(s).trim());
  return !t || /[.!?]$/.test(t) ? t : `${t}.`;
};
