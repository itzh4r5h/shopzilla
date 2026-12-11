// loads .env once and derives the values that depend on the environment
require("dotenv").config({ quiet: true });

const NODE_ENV = process.env.NODE_ENV || "development";

if (!["development", "production"].includes(NODE_ENV)) {
  throw new Error(`NODE_ENV must be "development" or "production", got "${NODE_ENV}"`);
}

const isProduction = NODE_ENV === "production";

const FRONTEND_URL = isProduction ? process.env.FRONTEND_URL_PROD : process.env.FRONTEND_URL_DEV;

if (!FRONTEND_URL) {
  throw new Error(`${isProduction ? "FRONTEND_URL_PROD" : "FRONTEND_URL_DEV"} is not set`);
}

module.exports = { NODE_ENV, isProduction, FRONTEND_URL };
