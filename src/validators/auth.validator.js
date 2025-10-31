 
/**
 * auth.validator.js
 * Professional-level validator for authentication inputs in auth-service-phase3-kafka
 * Validates login, registration, and token inputs
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import Joi from 'joi';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// const authSchemas = {
//   login: Joi.object({
//     email: Joi.string()
//       .email({ tlds: { allow: false } })
//       .max(255)
//       .required()
//       .messages({
//         'string.email': 'Invalid email format',
//         'string.max': 'Email must not exceed 255 characters',
//         'any.required': 'Email is required',
//       }),
//     password: Joi.string()
//       .min(8)
//       .max(128)
//       .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
//       .required()
//       .messages({
//         'string.min': 'Password must be at least 8 characters',
//         'string.max': 'Password must not exceed 128 characters',
//         'string.pattern.base': 'Password must contain uppercase, lowercase, number, and special character',
//         'any.required': 'Password is required',
//       }),
//     ipAddress: Joi.string().ip().required().messages({
//       'string.ip': 'Invalid IP address',
//       'any.required': 'IP address is required',
//     }),
//   }),

//   register: Joi.object({
//     email: Joi.string()
//       .email({ tlds: { allow: false } })
//       .max(255)
//       .required()
//       .messages({
//         'string.email': 'Invalid email format',
//         'string.max': 'Email must not exceed 255 characters',
//         'any.required': 'Email is required',
//       }),
//     password: Joi.string()
//       .min(8)
//       .max(128)
//       .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
//       .required()
//       .messages({
//         'string.min': 'Password must be at least 8 characters',
//         'string.max': 'Password must not exceed 128 characters',
//         'string.pattern.base': 'Password must contain uppercase, lowercase, number, and special character',
//         'any.required': 'Password is required',
//       }),
//     username: Joi.string()
//       .alphanum()
//       .min(3)
//       .max(50)
//       .required()
//       .messages({
//         'string.alphanum': 'Username must be alphanumeric',
//         'string.min': 'Username must be at least 3 characters',
//         'string.max': 'Username must not exceed 50 characters',
//         'any.required': 'Username is required',
//       }),
//     ipAddress: Joi.string().ip().required().messages({
//       'string.ip': 'Invalid IP address',
//       'any.required': 'IP address is required',
//     }),
//   }),

//   refreshToken: Joi.object({
//     refreshToken: Joi.string()
//       .uuid({ version: 'uuidv4' })
//       .required()
//       .messages({
//         'string.uuid': 'Invalid refresh token format',
//         'any.required': 'Refresh token is required',
//       }),
//     ipAddress: Joi.string().ip().required().messages({
//       'string.ip': 'Invalid IP address',
//       'any.required': 'IP address is required',
//     }),
//   }),
// };

// /**
//  * Validates authentication inputs
//  * @param {string} schemaName - Schema to use (login, register, refreshToken)
//  * @returns {Function} Express middleware
//  */
// function validateAuth(schemaName) {
//   return async (req, res, next) => {
//     try {
//       const schema = authSchemas[schemaName];
//       if (!schema) {
//         throw new Error('Invalid schema name');
//       }

//       await schema.validateAsync(req.body, { abortEarly: false });
//       LoggerUtil.info('Auth validation passed', { schema: schemaName, email: req.body.email });
//       next();
//     } catch (error) {
//       LoggerUtil.error('Auth validation failed', { schema: schemaName, error: error.message });
      
//       // Log validation failure audit event
//       try {
//         await AuditProducer.connect();
//         await AuditProducer.sendAuditEvent({
//           eventId: uuidv4(),
//           userId: req.body.email || null,
//           action: `AUTH_VALIDATION_FAILED_${schemaName.toUpperCase()}`,
//           ipAddress: req.body.ipAddress || 'unknown',
//           status: 'ERROR',
//           severity: 'MEDIUM',
//           timestamp: new Date().toISOString(),
//           metadata: { error: error.message },
//         });
//       } catch (auditError) {
//         LoggerUtil.error('Failed to log auth validation error', { error: auditError.message });
//       } finally {
//         await AuditProducer.disconnect().catch((err) =>
//           LoggerUtil.error('Producer disconnect failed', { error: err.message })
//         );
//       }

//       res.status(400).json({
//         status: 'error',
//         message: 'Validation failed',
//         errors: error.details ? error.details.map((err) => err.message) : [error.message],
//       });
//     }
//   };
// }

// export default validateAuth;
 

import Joi from 'joi';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

// Named validation schemas

export const passwordChangeSchema = Joi.object({
  oldPassword: Joi.string()
    .min(8)
    .max(128)
    .required()
    .messages({
      'string.min': 'Old password must be at least 8 characters',
      'string.max': 'Old password must not exceed 128 characters',
      'any.required': 'Old password is required',
    }),
  newPassword: Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .required()
    .messages({
      'string.min': 'New password must be at least 8 characters',
      'string.max': 'New password must not exceed 128 characters',
      'string.pattern.base': 'New password must contain uppercase, lowercase, number, and special character',
      'any.required': 'New password is required',
    }),
});

export const passwordResetRequestSchema = Joi.object({
  email: Joi.string()
    .email({ tlds: { allow: false } })
    .required()
    .messages({
      'string.email': 'Invalid email format',
      'any.required': 'Email is required to send reset instructions',
    }),
});

export const passwordResetSchema = Joi.object({
  token: Joi.string()
    .uuid()
    .required()
    .messages({
      'string.uuid': 'Invalid or expired reset token',
      'any.required': 'Reset token is required',
    }),
  newPassword: Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .required()
    .messages({
      'string.min': 'New password must be at least 8 characters',
      'string.max': 'New password must not exceed 128 characters',
      'string.pattern.base': 'Password must contain uppercase, lowercase, number, and special character',
      'any.required': 'New password is required',
    }),
});

export const validatePasswordStrengthSchema = Joi.object({
  password: Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .required()
    .messages({
      'string.min': 'Password must be at least 8 characters',
      'string.max': 'Password must not exceed 128 characters',
      'string.pattern.base': 'Password must contain uppercase, lowercase, number, and special character',
      'any.required': 'Password is required',
    }),
});

// Auth middleware schemas
const authSchemas = {
  login: Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .max(255)
      .required(),
    password: Joi.string()
      .min(8)
      .max(128)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
      .required(),
    ipAddress: Joi.string().ip().required(),
  }),

  register: Joi.object({
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .max(255)
      .required(),
    password: Joi.string()
      .min(8)
      .max(128)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
      .required(),
    username: Joi.string()
      .alphanum()
      .min(3)
      .max(50)
      .required(),
    ipAddress: Joi.string().ip().required(),
  }),

  refreshToken: Joi.object({
    refreshToken: Joi.string()
      .uuid({ version: 'uuidv4' })
      .required(),
    ipAddress: Joi.string().ip().required(),
  }),
};

// Middleware validator
function validateAuth(schemaName) {
  return async (req, res, next) => {
    try {
      const schema = authSchemas[schemaName];
      if (!schema) throw new Error('Invalid schema name');

      await schema.validateAsync(req.body, { abortEarly: false });
      LoggerUtil.info('Auth validation passed', { schema: schemaName, email: req.body.email });
      next();
    } catch (error) {
      LoggerUtil.error('Auth validation failed', { schema: schemaName, error: error.message });

      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: req.body.email || null,
          action: `AUTH_VALIDATION_FAILED_${schemaName.toUpperCase()}`,
          ipAddress: req.body.ipAddress || 'unknown',
          status: 'ERROR',
          severity: 'MEDIUM',
          timestamp: new Date().toISOString(),
          metadata: { error: error.message },
        });
      } catch (auditError) {
        LoggerUtil.error('Failed to log auth validation error', { error: auditError.message });
      } finally {
        await AuditProducer.disconnect().catch((err) =>
          LoggerUtil.error('Producer disconnect failed', { error: err.message })
        );
      }

      res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: error.details ? error.details.map((err) => err.message) : [error.message],
      });
    }
  };
}

// Default + named exports
export default validateAuth;

