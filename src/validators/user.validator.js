 
/**
 * user.validator.js
 * Professional-level validator for user inputs in auth-service-phase3-kafka
 * Validates user profile updates
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import Joi from 'joi';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const userSchemas = {
  updateProfile: Joi.object({
    userId: Joi.string()
      .uuid({ version: 'uuidv4' })
      .required()
      .messages({
        'string.uuid': 'Invalid user ID format',
        'any.required': 'User ID is required',
      }),
    username: Joi.string()
      .alphanum()
      .min(3)
      .max(50)
      .optional()
      .messages({
        'string.alphanum': 'Username must be alphanumeric',
        'string.min': 'Username must be at least 3 characters',
        'string.max': 'Username must not exceed 50 characters',
      }),
    email: Joi.string()
      .email({ tlds: { allow: false } })
      .max(255)
      .optional()
      .messages({
        'string.email': 'Invalid email format',
        'string.max': 'Email must not exceed 255 characters',
      }),
    ipAddress: Joi.string().ip().required().messages({
      'string.ip': 'Invalid IP address',
      'any.required': 'IP address is required',
    }),
  }),
};

/**
 * Validates user inputs
 * @param {string} schemaName - Schema to use (updateProfile)
 * @returns {Function} Express middleware
 */
function validateUser(schemaName) {
  return async (req, res, next) => {
    try {
      const schema = userSchemas[schemaName];
      if (!schema) {
        throw new Error('Invalid schema name');
      }

      await schema.validateAsync(req.body, { abortEarly: false });
      LoggerUtil.info('User validation passed', { schema: schemaName, userId: req.body.userId });
      next();
    } catch (error) {
      LoggerUtil.error('User validation failed', { schema: schemaName, error: error.message });
      
      // Log validation failure audit event
      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: req.body.userId || null,
          action: `USER_VALIDATION_FAILED_${schemaName.toUpperCase()}`,
          ipAddress: req.body.ipAddress || 'unknown',
          status: 'ERROR',
          severity: 'MEDIUM',
          timestamp: new Date().toISOString(),
          metadata: { error: error.message },
        });
      } catch (auditError) {
        LoggerUtil.error('Failed to log user validation error', { error: auditError.message });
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

export default validateUser;
 