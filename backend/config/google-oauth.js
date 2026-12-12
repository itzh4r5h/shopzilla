const crypto = require("crypto");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const { isProduction } = require("./env");

// oauth "state": a random value set in a cookie when sign in starts and sent to google, which
// returns it to the callback. a callback whose state doesn't match the cookie wasn't started in
// this browser (e.g. a forged link with the attacker's code), so it fails. no session is used,
// so the cookie is the store (passport gives the store only req, express puts res on req.res)
const STATE_COOKIE = "google_oauth_state";
const stateCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: "Lax", // sent on google's top-level redirect back to the callback
  path: "/",
};
const STATE_TTL = 10 * 60 * 1000; // time to finish signing in with google

const sameValue = (a, b) =>
  typeof a === "string" && typeof b === "string" && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const cookieStateStore = {
  store(req, callback) {
    const state = crypto.randomBytes(32).toString("hex");
    req.res.cookie(STATE_COOKIE, state, { ...stateCookieOptions, maxAge: STATE_TTL });
    callback(null, state);
  },

  // the state can be used once: the cookie is cleared whatever the result
  verify(req, state, callback) {
    const expected = req.cookies?.[STATE_COOKIE];
    req.res.clearCookie(STATE_COOKIE, stateCookieOptions);

    if (!sameValue(state, expected)) {
      return callback(null, false, { message: "invalid sign in request, please try again" });
    }
    callback(null, true);
  },
};

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
      scope: ["profile", "email"],
      store: cookieStateStore,
    },
    function (accessToken, refreshToken, profile, done) {
      return done(null, profile._json);
    }
  )
);
