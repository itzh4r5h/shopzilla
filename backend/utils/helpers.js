const crypto = require("crypto");
const mongoose = require("mongoose");
const { CustomError } = require("../middlewares/error-middleware");

// query string id -> ObjectId, 400 if it isn't a valid id
exports.toObjectId = (value, label) => {
  if (!mongoose.isValidObjectId(value)) {
    throw new CustomError(`invalid ${label}`, 400);
  }
  return new mongoose.Types.ObjectId(String(value));
};

exports.isOnlyDigits = (str) => {
  return /^\d+$/.test(str);
};

exports.createHashWithCrypto = (token) => {
  const hash = crypto.createHash("sha256").update(token).digest("hex");

  return hash;
};

const ALPHANUMERIC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I: easy to read out

// n random characters from ALPHANUMERIC
const randomCode = (length) =>
  Array.from({ length }, () => ALPHANUMERIC[crypto.randomInt(ALPHANUMERIC.length)]).join("");

// keeps letters and digits only, uppercase, at most `max` characters
const skuPart = (value, max) =>
  String(value ?? "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, max)
    .toUpperCase();

// "Men's T-Shirt (Blue)" -> "mens-t-shirt-blue"
exports.slugify = (text) =>
  String(text)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // accents
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/**
 * readable sku for a variant: BRAND-PRODUCT-OPTION...-RANDOM, e.g. "NIK-A1B2-RED-M-7F3K"
 * - brand: first 3 letters/digits
 * - productId: last 4 characters
 * - optionValues: [{ name, value }] in the product's option order, each value shortened to 3 characters
 * - 4 random characters so two variants never collide
 * empty parts are left out
 */
exports.generateSKU = ({ brand, productId, optionValues = [] }) =>
  [
    skuPart(brand, 3),
    skuPart(String(productId ?? "").slice(-4), 4),
    ...optionValues.map((option) => skuPart(option.value, 3)),
    randomCode(4),
  ]
    .filter(Boolean)
    .join("-");

exports.randomCode = randomCode;
