 
// /**
//  * mfa.validator.js
//  * Professional-level validator for MFA inputs in auth-service-phase3-kafka
//  * Validates TOTP codes and recovery codes
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import Joi from 'joi';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// const mfaSchemas = {
//   totp: Joi.object({
//     userId: Joi.string()
//       .uuid({ version: 'uuidv4' })
//       .required()
//       .messages({
//         'string.uuid': 'Invalid user ID format',
//         'any.required': 'User ID is required',
//       }),
//     totpCode: Joi.string()
//       .length(6)
//       .pattern(/^\d{6}$/)
//       .required()
//       .messages({
//         'string.length': 'TOTP code must be 6 digits',
//         'string.pattern.base': 'TOTP code must be numeric',
//         'any.required': 'TOTP code is required',
//       }),
//     ipAddress: Joi.string().ip().required().messages({
//       'string.ip': 'Invalid IP address',
//       'any.required': 'IP address is required',
//     }),
//   }),

//   recoveryCode: Joi.object({
//     userId: Joi.string()
//       .uuid({ version: 'uuidv4' })
//       .required()
//       .messages({
//         'string.uuid': 'Invalid user ID format',
//         'any.required': 'User ID is required',
//       }),
//     recoveryCode: Joi.string()
//       .length(12)
//       .alphanum()
//       .required()
//       .messages({
//         'string.length': 'Recovery code must be 12 characters',
//         'string.alphanum': 'Recovery code must be alphanumeric',
//         'any.required': 'Recovery code is required',
//       }),
//     ipAddress: Joi.string().ip().required().messages({
//       'string.ip': 'Invalid IP address',
//       'any.required': 'IP address is required',
//     }),
//   }),
// };

// /**
//  * Validates MFA inputs
//  * @param {string} schemaName - Schema to use (totp, recoveryCode)
//  * @returns {Function} Express middleware
//  */
// function validateMFA(schemaName) {
//   return async (req, res, next) => {
//     try {
//       const schema = mfaSchemas[schemaName];
//       if (!schema) {
//         throw new Error('Invalid schema name');
//       }

//       await schema.validateAsync(req.body, { abortEarly: false });
//       LoggerUtil.info('MFA validation passed', { schema: schemaName, userId: req.body.userId });
//       next();
//     } catch (error) {
//       LoggerUtil.error('MFA validation failed', { schema: schemaName, error: error.message });
      
//       // Log validation failure audit event
//       try {
//         await AuditProducer.connect();
//         await AuditProducer.sendAuditEvent({
//           eventId: uuidv4(),
//           userId: req.body.userId || null,
//           action: `MFA_VALIDATION_FAILED_${schemaName.toUpperCase()}`,
//           ipAddress: req.body.ipAddress || 'unknown',
//           status: 'ERROR',
//           severity: 'MEDIUM',
//           timestamp: new Date().toISOString(),
//           metadata: { error: error.message },
//         });
//       } catch (auditError) {
//         LoggerUtil.error('Failed to log MFA validation error', { error: auditError.message });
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

// export default validateMFA;
 


/**
 * mfa.validator.js
 * Professional-level validator for MFA inputs in auth-service-phase3-kafka
 * Validates TOTP codes and recovery codes
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import Joi from 'joi';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

// 📌 Named Schemas (for direct use in routes/controllers)
export const mfaSetupSchema = Joi.object({
  userId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.uuid': 'Invalid user ID format',
    'any.required': 'User ID is required',
  }),
  ipAddress: Joi.string().ip().required().messages({
    'string.ip': 'Invalid IP address',
    'any.required': 'IP address is required',
  }),
});

export const mfaVerifySchema = Joi.object({
  userId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.uuid': 'Invalid user ID format',
    'any.required': 'User ID is required',
  }),
  totpCode: Joi.string().length(6).pattern(/^\d{6}$/).required().messages({
    'string.length': 'TOTP code must be 6 digits',
    'string.pattern.base': 'TOTP code must be numeric',
    'any.required': 'TOTP code is required',
  }),
  ipAddress: Joi.string().ip().required().messages({
    'string.ip': 'Invalid IP address',
    'any.required': 'IP address is required',
  }),
});

export const mfaDisableSchema = Joi.object({
  userId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.uuid': 'Invalid user ID format',
    'any.required': 'User ID is required',
  }),
  confirmationCode: Joi.string().length(6).required().messages({
    'string.length': 'Confirmation code must be 6 digits',
    'any.required': 'Confirmation code is required',
  }),
  ipAddress: Joi.string().ip().required().messages({
    'string.ip': 'Invalid IP address',
    'any.required': 'IP address is required',
  }),
});

export const mfaBackupCodesSchema = Joi.object({
  userId: Joi.string().uuid({ version: 'uuidv4' }).required().messages({
    'string.uuid': 'Invalid user ID format',
    'any.required': 'User ID is required',
  }),
  recoveryCode: Joi.string().length(12).alphanum().required().messages({
    'string.length': 'Recovery code must be 12 characters',
    'string.alphanum': 'Recovery code must be alphanumeric',
    'any.required': 'Recovery code is required',
  }),
  ipAddress: Joi.string().ip().required().messages({
    'string.ip': 'Invalid IP address',
    'any.required': 'IP address is required',
  }),
});

// 🔁 Middleware-based validation (used by routes)
const mfaSchemas = {
  totp: mfaVerifySchema,
  recoveryCode: mfaBackupCodesSchema,
};

/**
 * Express middleware for validating MFA input
 * @param {string} schemaName - One of: 'totp', 'recoveryCode'
 */
function validateMFA(schemaName) {
  return async (req, res, next) => {
    try {
      const schema = mfaSchemas[schemaName];
      if (!schema) throw new Error('Invalid schema name');

      await schema.validateAsync(req.body, { abortEarly: false });

      LoggerUtil.info('MFA validation passed', {
        schema: schemaName,
        userId: req.body.userId,
      });

      next();
    } catch (error) {
      LoggerUtil.error('MFA validation failed', {
        schema: schemaName,
        error: error.message,
      });

      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: req.body.userId || null,
          action: `MFA_VALIDATION_FAILED_${schemaName.toUpperCase()}`,
          ipAddress: req.body.ipAddress || 'unknown',
          status: 'ERROR',
          severity: 'MEDIUM',
          timestamp: new Date().toISOString(),
          metadata: { error: error.message },
        });
      } catch (auditError) {
        LoggerUtil.error('Failed to log MFA validation error', {
          error: auditError.message,
        });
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

export default validateMFA;
