// src/services/email/email.service.js
const axios = require("axios");

const requiredFields = ["email", "title", "html"];

/**
 * @param {Object} payload
 * @returns {EmailPayload}
 * @throws {Error}
 */
function validateEmailPayload(payload) {
  const missing = requiredFields.filter(
    (field) => !payload[field] || typeof payload[field] !== "string",
  );

  if (missing.length > 0) {
    throw new Error(
      `Invalid email payload - missing or invalid fields: ${missing.join(", ")}`,
    );
  }

  // Optional: very basic email format check
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
    throw new Error("Invalid email format");
  }

  return payload;
}

/**
 * @typedef {Object} EmailService
 * @property {(payload: {email: string, title: string, html: string}) => Promise<any>} send
 */

/**
 * @returns {EmailService}
 */
function createEmailService() {
  const MAIL_API_URL = "https://spin-email-server.uhonmora.com/api/send-email";

  async function send({ email, title, html }) {
    const payload = validateEmailPayload({ email, title, html });

    try {
      const response = await axios.post(MAIL_API_URL, payload);

      if (response.status >= 200 && response.status < 300) {
        return response.data;
      }

      throw new Error(`Email service returned ${response.status}`);
    } catch (err) {
      // same error handling as before...
      throw err;
    }
  }

  return Object.freeze({
    send,
  });
}

module.exports = { createEmailService };
