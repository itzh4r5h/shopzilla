const { sendResponse } = require("./response");

const DAY = 24 * 60 * 60 * 1000;

// one place for the auth cookie options, used to set and to clear it
const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "None",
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
