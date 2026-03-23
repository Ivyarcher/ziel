const http = require("http");
const express = require("express");
require("dotenv").config();
const morgan = require("morgan");
const mainApp = express();

mainApp.use(express.json());
mainApp.use(express.urlencoded({ extended: true }));
mainApp.use(require("cors")());
const rateLimit = require("express-rate-limit");
const appV1 = require("./app_v1");
const sequelize = require("./config/db");
const {
  cacheMiddleware,
  clearUserCache,
} = require("./src_v1/middleware/catche");
const { API_DOCS_URL, PORT } = require("./src_v1/utils/env");
const { logger, morganMiddleware } = require("./src_v1/utils/logger");
const restrictToClients = require("./src_v1/middleware/client_restriction");
// const adminV1 = require("./admin_v1");

mainApp.use((req, res, next) => {
  const ip =
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    req.socket.remoteAddress ||
    "Unknown IP";

  if (ip === "127.0.0.1" || ip.startsWith("::1") || ip.startsWith("10.")) {
    req.geo = { city: "Local", region: "Local", country: "Local" };
  } else {
    // Default for public IPs so Morgan doesn't crash or hang
    req.geo = { city: "Public", region: "External", country: "Unknown" };
  }
  
  next(); // Always call next() to let the request continue!
});

morgan.token("location", (req) => {
  if (!req.geo) return "Unknown, Unknown, Unknown";
  return `${req.geo.city}, ${req.geo.region}, ${req.geo.country}`;
});

mainApp.use(
  morgan(
    ':remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" ":location"',
  ),
);

mainApp.use(morganMiddleware);

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10000, // Limit each IP to 100 requests per `window` (here, per 15 minutes).
  standardHeaders: "draft-8", // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
  // store: ... , // Redis, Memcached, etc. See below.
});
mainApp.use(limiter);

// mainApp.use(restrictToClients);

mainApp.set("trust proxy", 1);
const initializeDatabase = async () => {
  try {
    await sequelize.sync({ force: false });
    logger.info("✅ Database connected successfully");
  } catch (error) {
    logger.error("❌ Database connection failed:", error);
    process.exit(1);
  }
};
initializeDatabase();

mainApp.use((req, res, next) => {
  if (req.method === "GET") {
    return cacheMiddleware(req, res, next);
  }
  if (req.method === "POST") {
    return clearUserCache(req, res, next);
  }
  if (req.method === "PATCH") {
    return clearUserCache(req, res, next);
  }
  next();
});

mainApp.use("/api/v1", appV1);
// mainApp.use("/api/v1/admin", adminV1);

mainApp.get("/", (req, res) => {
  res.status(200).json({
    message: "Welcome to the SPIN AFRICA API",
    versions: {
      v1: "/api/v1",
    },
    documentation: API_DOCS_URL,
    timestamp: new Date().toISOString(),
  });
});

const PORT_NUMBER = PORT || 4000;

const server = http.createServer(mainApp);

server.listen(PORT_NUMBER, () => {
  logger.info(`Server started on port ${PORT_NUMBER}`);
});
