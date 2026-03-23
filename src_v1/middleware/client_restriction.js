const { FORBIDDEN } = require("../enums/http_status_codes");
const { ALLOWED_AGENT } = require("../utils/env");
const { logger } = require("../utils/logger");
const { errorResponse } = require("../utils/response_handler");

// You can later move these to .env
const ALLOWED_CLIENTS = {
  "X-Client-App": ALLOWED_AGENT, // change this!
};

const restrictToClients = (req, res, next) => {
  const clientHeader = req.headers["x-client-app"]; // lowercase header names in Express

  if (!clientHeader || clientHeader !== ALLOWED_CLIENTS["X-Client-App"]) {
    logger.warn(
      `Unauthorized client attempt - IP: ${req.ip} - Header: ${clientHeader || "missing"}`,
    );
    return errorResponse(
      res,
      {
        message: "Access denied: invalid or missing client identifier",
        code: "CLIENT_NOT_ALLOWED",
      },
      FORBIDDEN, // 403
    );
  }

  // Optional: extra checks
  const origin = req.headers.origin || req.headers.referer;
  if (
    origin &&
    !origin.includes("yourdomain.com") &&
    !origin.includes("localhost")
  ) {
    // You can log suspicious origins
    logger.warn(`Suspicious origin: ${origin}`);
    // → still allow if header is correct, or block if you want stricter
  }

  next();
};

module.exports = restrictToClients;
