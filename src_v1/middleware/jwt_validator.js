const jwt = require('jsonwebtoken');

const { FORBIDDEN, UNAUTHORIZED } = require('../enums/http_status_codes');
const { hasPermission } = require('../service/user_permission');
const { JWT_SECRET } = require('../utils/env');
const { errorResponse } = require('../utils/response_handler');

/**
 * JWT Authentication & Authorization Middleware
 * @param {string[]} [requiredRoles=[]] - Array of allowed roles (usertype)
 * @param {string} [requiredPermission=null] - Optional specific permission to check
 * @returns {Function} Express middleware
 */
const verifyToken =
  (requiredRoles = [], requiredPermission = null) =>
  (req, res, next) => {
    // 1. Extract token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, { message: 'Access denied. No token provided.' }, UNAUTHORIZED);
    }

    const token = authHeader.split(' ')[1];

    // 2. Verify token
    try {
      const decoded = jwt.verify(token, JWT_SECRET);

      // Attach decoded user to request
      req.user = decoded;

      // 3. Role-based authorization (if roles are required)
      if (requiredRoles.length > 0) {
        const userRole = decoded.status; // or decoded.role — choose ONE consistently!

        if (!userRole || !requiredRoles.includes(userRole)) {
          return errorResponse(
            res,
            { message: 'Access denied. You do not have the required role.' },
            FORBIDDEN
          );
        }
      }

      // 4. Permission-based authorization (if a specific permission is required)
      if (requiredPermission) {
        if (!hasPermission(decoded.usertype, requiredPermission)) {
          return errorResponse(
            res,
            { message: 'Access denied. Insufficient permissions.' },
            FORBIDDEN
          );
        }
      }

      // All checks passed → proceed
      next();
    } catch (error) {
      // Distinguish common JWT errors
      let message = 'Invalid token';
      if (error.name === 'TokenExpiredError') {
        message = 'Token has expired';
      } else if (error.name === 'JsonWebTokenError') {
        message = 'Malformed token';
      }

      return errorResponse(res, { message }, UNAUTHORIZED);
    }
  };

// Optional: Very strict admin-only middleware (if you still need it)
const verifySuperAdmin = () => verifyToken(['superadmin'], null);

module.exports = {
  verifyToken,
  verifySuperAdmin,
};
