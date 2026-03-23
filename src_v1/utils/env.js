const dotenv = require('dotenv');

dotenv.config();

module.exports = {
  PORT: process.env.PORT || 4000,
  API_DOCS_URL: process.env.API_DOCS_URL || 'http://localhost:4000/api-docs',
  JWT_SECRET: process.env.JWT_SECRET,
  ALLOWED_AGENT: process.env.ALLOWED_CLIENTS,
  TOKENDATE: process.env.TOKENDATE,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_APP_PASSWORD: process.env.EMAIL_APP_PASSWORD,
};
