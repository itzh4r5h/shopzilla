// env configuration (loads .env), must be first so every module sees the variables
const { FRONTEND_URL, PORT, isProduction } = require('./config/env')
const { connectDatabase, disconnectDatabase } = require('./config/database')
const { startCheckoutExpiry } = require('./utils/checkout')

const express = require('express')
const app  = express()
const passport = require('passport')
const cookieParser = require('cookie-parser')
const cors = require('cors')

// production runs behind one reverse proxy (e.g. nginx on the vps): trust its X-Forwarded-For /
// X-Forwarded-Proto so req.ip (rate limiting) and https detection (secure cookies) see the real client.
// development has no proxy, so forwarded headers are ignored and can't be used to fake the ip
app.set("trust proxy", isProduction ? 1 : false);

const { errorMiddleware, notFound } = require('./middlewares/error-middleware')
const { sameOriginOnly } = require('./middlewares/origin-middleware')
app.use(cors({
    origin: FRONTEND_URL,
    credentials: true
  }))

// csrf: requests that change something must come from the frontend
app.use(sameOriginOnly)

app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({extended:true}))
app.use(passport.initialize())

require('./config/google-oauth')

// route imports
const product = require('./routes/product-route')
const user = require('./routes/user-route')
const order = require('./routes/order-route')
const payment = require('./routes/payment-route')
const seller = require('./routes/seller-route')
const admin = require('./routes/admin-route')
const sitemap = require('./routes/sitemap-route')


app.use('/api/v1/admin',admin)
app.use('/api/v1',product)
app.use('/api/v1',user)
app.use('/api/v1',order)
app.use('/api/v1',payment)
app.use('/api/v1',seller)

// /sitemap.xml, at the site root (nginx forwards it here)
app.use(sitemap)

// no route matched
app.use(notFound)

//error handling middleware
app.use(errorMiddleware)


// ========================= START / STOP =========================
// no uncaughtException / unhandledRejection handlers on purpose: node's default already
// prints the full stack and exits with code 1, and after such an error the process state
// can't be trusted anyway, so the process manager (pm2, systemd, nodemon...) restarts it.

const SHUTDOWN_TIMEOUT = 10 * 1000;

// stop background jobs and new requests, let running ones finish, then close mongodb
const shutdown = (server, stopJobs) => (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    stopJobs();

    // don't hang forever if some connection never closes
    setTimeout(() => {
        console.error('[server] shutdown timed out, forcing exit');
        process.exit(1);
    }, SHUTDOWN_TIMEOUT).unref();

    server.close(async () => {
        try {
            await disconnectDatabase();
            process.exit(0);
        } catch (err) {
            console.error('[server] error while shutting down:', err.message);
            process.exit(1);
        }
    });
};

// database first, so the server never takes requests it can't serve
const startServer = async () => {
    await connectDatabase();

    const server = app.listen(PORT, (err) => {
        // e.g. EADDRINUSE: port already taken
        if (err) {
            console.error(`[server] failed to listen on port ${PORT}:`, err.message);
            process.exit(1);
        }
        console.log(`[server] listening on http://localhost:${PORT}`);
    });

    // releases the stock of checkouts that weren't paid in time
    const stopCheckoutExpiry = startCheckoutExpiry();

    const stop = shutdown(server, stopCheckoutExpiry);
    process.once('SIGTERM', stop); // sent by pm2 / systemd / docker on restart or stop
    process.once('SIGINT', stop); // ctrl + c
};

startServer().catch((err) => {
    console.error('[server] failed to start:', err.message);
    process.exit(1);
});
