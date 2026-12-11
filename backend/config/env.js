// loads .env once and derives the values that depend on the environment
require("dotenv").config({ quiet: true });

// returns the variable, or stops the app at startup with a clear message
const required = (name) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

const NODE_ENV = process.env.NODE_ENV || "development";

if (!["development", "production"].includes(NODE_ENV)) {
  throw new Error(`NODE_ENV must be "development" or "production", got "${NODE_ENV}"`);
}

const isProduction = NODE_ENV === "production";

const FRONTEND_URL = required(isProduction ? "FRONTEND_URL_PROD" : "FRONTEND_URL_DEV");
const PORT = required("PORT");
const MONGODB_URI = required("MONGODB_URI");

module.exports = { NODE_ENV, isProduction, FRONTEND_URL, PORT, MONGODB_URI };
