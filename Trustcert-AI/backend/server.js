const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const certificateRoutes = require("./routes/certificate");
const verifyRoutes = require("./routes/verify");
const adminRoutes = require("./routes/admin");

const dns = require("dns");

if (!process.env.VERCEL) {
  dns.setServers(["8.8.8.8", "8.8.4.4"]);
}
const app = express();

const allowedOrigins = (
  process.env.FRONTEND_ORIGIN || "http://localhost:5173,http://localhost:3000"
)
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    if (!origin) return callback(null, { origin: true });

    const normalized = origin.replace(/\/+$/, "");
    const requestHost = req.headers["x-forwarded-host"] || req.headers.host;
    let isSameHost = false;
    if (requestHost) {
      try {
        isSameHost = new URL(origin).host === requestHost;
      } catch {
        isSameHost = false;
      }
    }

    if (
      isSameHost ||
      allowedOrigins.includes("*") ||
      allowedOrigins.includes(normalized) ||
      /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(normalized)
    ) {
      return callback(null, { origin: true });
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  })
);
const crypto = require("crypto");

app.use(express.json({ limit: "10mb" }));

if (process.env.INTERNAL_API_KEY) {
  const expectedKey = Buffer.from(process.env.INTERNAL_API_KEY);
  app.use((req, res, next) => {
    const provided = req.headers["x-internal-api-key"];
    if (typeof provided !== "string") {
      return res.status(403).json({ error: "Forbidden" });
    }
    const providedBuf = Buffer.from(provided);
    if (
      providedBuf.length !== expectedKey.length ||
      !crypto.timingSafeEqual(providedBuf, expectedKey)
    ) {
      return res.status(403).json({ error: "Forbidden" });
    }
    next();
  });
}

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/trustcert";
let dbConnectPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!dbConnectPromise) {
    dbConnectPromise = mongoose.connect(MONGODB_URI).catch((err) => {
      dbConnectPromise = null;
      throw err;
    });
  }
  return dbConnectPromise;
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "trustcert-backend" });
});

app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    next(err);
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/verify", verifyRoutes);
app.use("/api/admin", adminRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Internal server error" });
});

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB()
    .then(() => {
      console.log("MongoDB connected");
      app.listen(PORT, () => console.log("Backend running on http://localhost:" + PORT));
    })
    .catch((err) => {
      console.error("MongoDB connection failed:");
      console.error(err);
      process.exit(1);
    });
}

module.exports = app;
