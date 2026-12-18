const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const routes = require("./routes");

const DEFAULT_WEB_ROOT = path.resolve(__dirname, "../../clients/web-app");

function timingSafeEqualString(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) {
    // Still exercise timingSafeEqual with equal-length buffers to avoid a
    // pure length short-circuit timing signal on the expected token.
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildCorsMiddleware(corsOriginsEnv) {
  const raw = corsOriginsEnv == null ? "" : String(corsOriginsEnv).trim();
  if (!raw || raw === "*") {
    return cors();
  }
  const allowed = raw.split(",").map((s) => s.trim()).filter(Boolean);
  return cors({
    origin(origin, callback) {
      // Non-browser / same-origin requests often omit Origin.
      if (!origin || allowed.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  });
}

function bearerAuth(expectedToken) {
  return function requireBearer(req, res, next) {
    if (!expectedToken) {
      next();
      return;
    }
    const header = req.get("authorization") || "";
    const match = /^Bearer\s+(.+)$/i.exec(header);
    const presented = match ? match[1] : "";
    if (!presented || !timingSafeEqualString(presented, expectedToken)) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    next();
  };
}

function createApp(options = {}) {
  const corsOrigins =
    options.corsOrigins !== undefined
      ? options.corsOrigins
      : process.env.TASKIFY_CORS_ORIGINS;
  const apiToken =
    options.apiToken !== undefined
      ? options.apiToken
      : process.env.TASKIFY_API_TOKEN;
  const webRoot =
    options.webRoot !== undefined
      ? options.webRoot
      : process.env.TASKIFY_WEB_ROOT || DEFAULT_WEB_ROOT;

  const app = express();

  app.use(buildCorsMiddleware(corsOrigins));
  app.use(express.json());

  const token = apiToken == null ? "" : String(apiToken).trim();
  app.use("/api/v1", bearerAuth(token || null), routes);

  app.get("/health", (req, res) => {
    res.json({ status: "ok", service: "interval-taskify" });
  });

  if (webRoot && fs.existsSync(webRoot)) {
    app.use(express.static(webRoot));
  }

  return app;
}

const app = createApp();
module.exports = app;
module.exports.createApp = createApp;
