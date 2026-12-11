const mongoose = require("mongoose");
const { MONGODB_URI } = require("./env");

let isClosing = false;

// after the first connection mongoose reconnects on its own, these only report it.
// added after connecting, so a failed startup or a normal shutdown isn't reported as a drop
const watchConnection = () => {
  const { connection } = mongoose;
  connection.on("disconnected", () => {
    if (!isClosing) console.warn("[mongodb] connection lost, reconnecting...");
  });
  connection.on("reconnected", () => console.log("[mongodb] reconnected"));
  connection.on("error", (err) => console.error("[mongodb] error:", err.message));
};

// connects once at startup; throws if mongodb can't be reached (the caller decides what to do)
const connectDatabase = async () => {
  const { connection } = await mongoose.connect(MONGODB_URI, {
    serverSelectionTimeoutMS: 10000, // fail startup after 10s instead of the default 30s
  });
  console.log(`[mongodb] connected to ${connection.host}`);
  watchConnection();
};

const disconnectDatabase = () => {
  isClosing = true;
  return mongoose.connection.close();
};

module.exports = { connectDatabase, disconnectDatabase };
