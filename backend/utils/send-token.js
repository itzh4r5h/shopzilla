const { sendResponse } = require("./response");
const { isProduction } = require("../config/env");

const DAY = 24 * 60 * 60 * 1000;

// one place for the auth cookie options, used to set and to clear it.
// the frontend and the api are on the same site (production: nginx serves the api under /api
// of the frontend's domain; development: both on localhost), so the cookie never has to go
// cross-site. lax keeps other sites from sending it on their POST requests (csrf).
// secure (https only) in production; development runs on plain http.
// httpOnly: javascript never needs the token, and this keeps it away from XSS.
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "Lax",
  path: "/",
};

const setAuthCookie = (res, user) => {
  res.cookie("token", user.getJWTToken(), {
    ...cookieOptions,
    maxAge: Number(process.env.COOKIE_EXPIRE) * DAY,
  });
};

const clearAuthCookie = (res) => {
  res.clearCookie("token", cookieOptions);
};

// the user as the client gets it (private fields removed by toJSON).
// isPasswordExists is only accurate when the user was queried with .select("+password")
const userPayload = (user) => ({
  user: user.toJSON(),
  isPasswordExists: Boolean(user.password),
});

// logs the user in: sets the jwt cookie and sends the user
const sendToken = (res, user, statusCode, message) => {
  setAuthCookie(res, user);
  return sendResponse(res, statusCode, { message, data: userPayload(user) });
};

module.exports = { sendToken, setAuthCookie, clearAuthCookie, userPayload };
