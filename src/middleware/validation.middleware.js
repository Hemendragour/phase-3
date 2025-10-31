
// // /**
// //  * validation.middleware.js
// //  * Professional-level input validation middleware for auth-service-phase3-kafka
// //  * Validates request inputs using validator.util.js
// //  * Compliant with NIST 800-63B and OWASP guidelines
// //  */

// // import ValidatorUtil from '../utils/validator.util.js';
// // import ResponseUtil from '../utils/response.util.js';
// // import LoggerUtil from '../utils/logger.util.js';
// // import { AuditLog } from '../models/index.js';

// // const validationMiddleware = (schema, target = 'body') => async (req, res, next) => {
// //   const ipAddress = req.ip;
// //   const userId = req.user?.userId || null;

// //   try {
// //     // Extract data to validate
// //     const data = req[target] || {};

// //     // Validate data
// //     const validation = await ValidatorUtil.validate(data, schema, userId, ipAddress);
// //     if (!validation.isValid) {
// //       await AuditLog.logAction({
// //         userId,
// //         action: 'VALIDATION_FAILED',
// //         ipAddress,
// //         status: 'FAILED',
// //         severity: 'MEDIUM',
// //         metadata: { errors: validation.errors, path: req.path },
// //       });
// //       return res.status(400).json(ResponseUtil.validationError(validation.errors));
// //     }

// //     LoggerUtil.info('Input validation successful', { userId, ipAddress, path: req.path });
// //     next();
// //   } catch (error) {
// //     LoggerUtil.error('Input validation failed', { error: error.message, userId, ipAddress });
// //     await AuditLog.logAction({
// //       userId,
// //       action: 'VALIDATION_ERROR',
// //       ipAddress,
// //       status: 'FAILED',
// //       severity: 'HIGH',
// //       metadata: { error: error.message },
// //     });
// //     return res.status(500).json(ResponseUtil.error('Internal server error'));
// //   }
// // };

// // export default validationMiddleware;




// /**
//  * validation.middleware.js
//  * Professional-level input validation middleware for auth-service-phase3-kafka
//  * Validates request inputs using validator.util.js
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import ValidatorUtil from '../utils/validator.util.js';
// import ResponseUtil from '../utils/response.util.js';
// import LoggerUtil from '../utils/logger.util.js';
// import { AuditLog } from '../models/index.js';

// const validationMiddleware = (schema, target = 'body') => async (req, res, next) => {
//   const ipAddress = req.ip || 'unknown';
//   const userId = req.session?.userId || null;
//   const correlationId = req.correlationId || 'unknown';

//   try {
//     // Extract data to validate
//     const data = req[target] || {};

//     // Validate data
//     const validation = await ValidatorUtil.validate(data, schema, userId, ipAddress);
//     if (!validation.isValid) {
//       await AuditLog.logAction({
//         userId,
//         action: 'VALIDATION_FAILED',
//         ipAddress,
//         status: 'FAILED',
//         severity: 'MEDIUM',
//         metadata: { errors: validation.errors, path: req.path, correlationId },
//       });
//       return res.status(400).json(
//         ResponseUtil.validationError(validation.errors, correlationId)
//       );
//     }

//     LoggerUtil.info('Input validation successful', { userId, ipAddress, path: req.path, correlationId });
//     next();
//   } catch (error) {
//     LoggerUtil.error('Input validation failed', { error: error.message, userId, ipAddress, correlationId });
//     await AuditLog.logAction({
//       userId,
//       action: 'VALIDATION_ERROR',
//       ipAddress,
//       status: 'FAILED',
//       severity: 'HIGH',
//       metadata: { error: error.message, path: req.path, correlationId },
//     });
//     return res.status(500).json(
//       ResponseUtil.error('Internal server error', correlationId)
//     );
//   }
// };

// // Schemas for login and logout
// const loginSchema = {
//   email: {
//     type: 'string',
//     required: true,
//     format: 'email',
//     minLength: 5,
//     maxLength: 255,
//     transform: (value) => value.toLowerCase().trim(),
//     validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
//     error: 'Valid email is required',
//   },
//   password: {
//     type: 'string',
//     required: true,
//     minLength: 8,
//     maxLength: 128,
//     validate: (value) => /[A-Z]/.test(value) && /[a-z]/.test(value) && /[0-9]/.test(value) && /[!@#$%^&*]/.test(value),
//     error: 'Password must be 8-128 characters with uppercase, lowercase, number, and special character',
//   },
// };

// const logoutSchema = {
//   // No body validation; session check handled in middleware
// };

// // Specific validation middleware for login and logout
// export const validateLogin = validationMiddleware(loginSchema, 'body');
// export const validateLogout = async (req, res, next) => {
//   const ipAddress = req.ip || 'unknown';
//   const userId = req.session?.userId || null;
//   const correlationId = req.correlationId || 'unknown';

//   try {
//     if (!req.session?.userId) {
//       await AuditLog.logAction({
//         userId,
//         action: 'VALIDATION_FAILED',
//         ipAddress,
//         status: 'FAILED',
//         severity: 'MEDIUM',
//         metadata: { error: 'No active session', path: req.path, correlationId },
//       });
//       return res.status(400).json(
//         ResponseUtil.validationError([{ field: 'session', message: 'No active session' }], correlationId)
//       );
//     }
//     LoggerUtil.info('Logout validation successful', { userId, ipAddress, path: req.path, correlationId });
//     next();
//   } catch (error) {
//     LoggerUtil.error('Logout validation failed', { error: error.message, userId, ipAddress, correlationId });
//     await AuditLog.logAction({
//       userId,
//       action: 'VALIDATION_ERROR',
//       ipAddress,
//       status: 'FAILED',
//       severity: 'HIGH',
//       metadata: { error: error.message, path: req.path, correlationId },
//     });
//     return res.status(500).json(
//       ResponseUtil.error('Internal server error', correlationId)
//     );
//   }
// };

// export default validationMiddleware;





/**
 * validation.middleware.js
 * Professional-level input validation middleware for auth-service-phase3-kafka
 * Validates request inputs using validator.util.js
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import LoggerUtil from '../utils/logger.util.js';
import { AuditLog } from '../models/index.js';

const validationMiddleware = (schema, target = 'body') => async (req, res, next) => {
  const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
  const userId = req.session?.userId || null;
  const correlationId = req.correlationId || req.headers['x-correlation-id'] || 'unknown';

  try {
    const data = req[target] || {};
    const validation = await ValidatorUtil.validate(data, schema, userId, ipAddress);

    if (!validation.isValid) {
      await AuditLog.logAction({
        userId,
        action: 'VALIDATION_FAILED',
        ipAddress,
        status: 'FAILED',
        severity: 'MEDIUM',
        metadata: { errors: validation.errors, path: req.path, correlationId },
      });
      return res.status(400).json(ResponseUtil.validationError(validation.errors, correlationId));
    }

    LoggerUtil.info('Input validation successful', { userId, ipAddress, path: req.path, correlationId });
    next();
  } catch (error) {
    LoggerUtil.error('Input validation failed', { error: error.message, userId, ipAddress, correlationId });
    await AuditLog.logAction({
      userId,
      action: 'VALIDATION_ERROR',
      ipAddress,
      status: 'FAILED',
      severity: 'HIGH',
      metadata: { error: error.message, path: req.path, correlationId },
    });
    return res.status(500).json(ResponseUtil.error('Internal server error', correlationId));
  }
};

// 📌 SCHEMAS

const loginSchema = {
  email: {
    type: 'string',
    required: true,
    format: 'email',
    minLength: 5,
    maxLength: 255,
    transform: (value) => value.toLowerCase().trim(),
    validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    error: 'Valid email is required',
  },
  password: {
    type: 'string',
    required: true,
    minLength: 8,
    maxLength: 128,
    validate: (value) =>
      /[A-Z]/.test(value) &&
      /[a-z]/.test(value) &&
      /[0-9]/.test(value) &&
      /[!@#$%^&*()_+\-=\[\]{}|;':"\\,.<>?]/.test(value),
    error: 'Password must be 8-128 characters with uppercase, lowercase, number, and special character',
  },
};

const oauthLoginSchema = {
  provider: {
    type: 'string',
    required: true,
    validate: (value) => ['google', 'facebook', 'github'].includes(value.toLowerCase()),
    transform: (value) => value.toLowerCase().trim(),
    error: 'Provider must be one of: google, facebook, github',
  },
  accessToken: {
    type: 'string',
    required: true,
    minLength: 10,
    maxLength: 4096,
    validate: (value) => /^[A-Za-z0-9\-_=+/]+\.?[A-Za-z0-9\-_=+/]*\.?[A-Za-z0-9\-_=+/]*$/.test(value),
    error: 'Valid access token is required',
  },
  redirectUri: {
    type: 'string',
    required: true,
    format: 'uri',
    minLength: 1,
    maxLength: 2048,
    validate: (value) => {
      try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol);
      } catch {
        return false;
      }
    },
    error: 'Valid redirect URI is required',
  },
};

const tokenRefreshSchema = {
  refreshToken: {
    type: 'string',
    required: true,
    format: 'uuid',
    validate: (value) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
    error: 'Valid UUID refresh token is required',
  },
  ipAddress: {
    type: 'string',
    required: false,
    format: 'ip',
    validate: (value) => {
      const ipv4 = /^(25[0-5]|2[0-4]\d|[01]?\d\d?)\.((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){2}(25[0-5]|2[0-4]\d|[01]?\d\d?)$/;
      const ipv6 = /([a-fA-F\d]{1,4}:){7}[a-fA-F\d]{1,4}/;
      return ipv4.test(value) || ipv6.test(value);
    },
    error: 'Valid IP address is required',
  },
};

const tokenRevokeSchema = {
  token: {
    type: 'string',
    required: true,
    minLength: 10,
    maxLength: 4096,
    validate: (value) => /^[A-Za-z0-9\-_=+/]+\.?[A-Za-z0-9\-_=+/]*\.?[A-Za-z0-9\-_=+/]*$/.test(value),
    error: 'Valid token is required',
  },
};

const userUpdateSchema = {
  username: {
    type: 'string',
    required: false,
    minLength: 3,
    maxLength: 50,
    validate: (v) => /^[a-zA-Z0-9_]+$/.test(v),
    error: 'Username must be 3-50 characters and alphanumeric',
  },
  bio: {
    type: 'string',
    required: false,
    maxLength: 200,
    validate: () => true,
    error: 'Bio must be under 200 characters',
  },
  avatarUrl: {
    type: 'string',
    required: false,
    validate: (v) => v.startsWith('http://') || v.startsWith('https://'),
    error: 'Avatar URL must be a valid link',
  },
};

const userDeleteSchema = {
  userId: {
    type: 'string',
    required: true,
    format: 'uuid',
    validate: (value) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
    error: 'Valid user ID (UUID) is required',
  },
};

// ✅ NEW: Admin Action Schema
const adminActionSchema = {
  adminId: {
    type: 'string',
    required: true,
    format: 'uuid',
    validate: (value) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
    error: 'Valid admin ID is required',
  },
  targetUserId: {
    type: 'string',
    required: true,
    format: 'uuid',
    validate: (value) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value),
    error: 'Valid target user ID is required',
  },
  actionType: {
    type: 'string',
    required: true,
    validate: (value) => ['ban', 'promote', 'demote', 'warn'].includes(value.toLowerCase()),
    transform: (value) => value.toLowerCase().trim(),
    error: 'Action type must be one of: ban, promote, demote, warn',
  },
  reason: {
    type: 'string',
    required: true,
    minLength: 5,
    maxLength: 500,
    error: 'Reason must be 5–500 characters long',
  },
};

// ✅ NEW: Analytics Query Schema
const analyticsQuerySchema = {
  startDate: {
    type: 'string',
    required: false,
    format: 'date',
    validate: (value) => {
      if (!value) return true;
      const date = new Date(value);
      return !isNaN(date.getTime()) && date <= new Date();
    },
    transform: (value) => value ? new Date(value).toISOString() : undefined,
    error: 'Start date must be a valid date in the past',
  },
  endDate: {
    type: 'string',
    required: false,
    format: 'date',
    validate: (value) => {
      if (!value) return true;
      const date = new Date(value);
      return !isNaN(date.getTime()) && date <= new Date();
    },
    transform: (value) => value ? new Date(value).toISOString() : undefined,
    error: 'End date must be a valid date in the past',
  },
};

// 📦 EXPORTS
export const validateLogin = validationMiddleware(loginSchema, 'body');
export const validateLogout = async (req, res, next) => {
  const ipAddress = req.ip || req.connection.remoteAddress || 'unknown';
  const userId = req.session?.userId || null;
  const correlationId = req.correlationId || req.headers['x-correlation-id'] || 'unknown';

  try {
    if (!req.session?.userId) {
      await AuditLog.logAction({
        userId,
        action: 'VALIDATION_FAILED',
        ipAddress,
        status: 'FAILED',
        severity: 'MEDIUM',
        metadata: { error: 'No active session', path: req.path, correlationId },
      });
      return res.status(401).json(ResponseUtil.validationError([{ field: 'session', message: 'No active session found' }], correlationId));
    }
    LoggerUtil.info('Logout validation successful', { userId, ipAddress, path: req.path, correlationId });
    next();
  } catch (error) {
    LoggerUtil.error('Logout validation failed', { error: error.message, userId, ipAddress, correlationId });
    await AuditLog.logAction({
      userId,
      action: 'VALIDATION_ERROR',
      ipAddress,
      status: 'FAILED',
      severity: 'HIGH',
      metadata: { error: error.message, path: req.path, correlationId },
    });
    return res.status(500).json(ResponseUtil.error('Internal server error', correlationId));
  }
};

export const validateOAuthLogin = validationMiddleware(oauthLoginSchema, 'body');
export const validateTokenRefresh = validationMiddleware(tokenRefreshSchema, 'body');
export const validateTokenRevoke = validationMiddleware(tokenRevokeSchema, 'body');
export const validateUserUpdate = validationMiddleware(userUpdateSchema, 'body');
export const validateUserDelete = validationMiddleware(userDeleteSchema, 'body');
export const validateAdminAction = validationMiddleware(adminActionSchema, 'body');
export const validateAnalyticsQuery = validationMiddleware(analyticsQuerySchema, 'query');

export default validationMiddleware;

