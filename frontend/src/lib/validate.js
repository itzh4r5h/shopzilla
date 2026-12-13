// Client-side checks that mirror the API's rules (api-guide §2–§4), so the
// user hears about a mistake before a round trip. The API still decides.

export const PASSWORD_RULE = "Use 8 to 20 characters. Include an uppercase letter, a lowercase letter, a digit and one of ! @ # $ % ^ & *.";

export const passwordProblem = (pw = "") => {
  if (pw.length < 8 || pw.length > 20) return "use 8 to 20 characters.";
  if (/[^A-Za-z0-9!@#$%^&*]/.test(pw)) return "use only letters, digits and ! @ # $ % ^ & *.";
  if (!/[a-z]/.test(pw)) return "add a lowercase letter.";
  if (!/[A-Z]/.test(pw)) return "add an uppercase letter.";
  if (!/\d/.test(pw)) return "add a digit.";
  if (!/[!@#$%^&*]/.test(pw)) return "add one of ! @ # $ % ^ & *.";
  return null;
};

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
/** For a photo the user will crop first: only the type matters, the cropped copy is small. */
export const imageTypeProblem = (file) => {
  if (!file || !file.size) return "select a photo.";
  if (!IMAGE_TYPES.includes(file.type)) return "use a PNG, JPEG or WebP file.";
  return null;
};

export const imageProblem = (file) => {
  if (!file || !file.size) return "select a photo.";
  if (!IMAGE_TYPES.includes(file.type)) return "use a PNG, JPEG or WebP file.";
  if (file.size > 1024 * 1024) return "the maximum size of a photo is 1 MB.";
  return null;
};

/** `{ ok: false, message, field }` in the same shape an API failure takes. */
export const invalid = (message, field) => ({ ok: false, message, field });
