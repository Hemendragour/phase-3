 
/**
 * common.validator.js
 * Professional-level common validator for shared inputs in auth-service-phase3-kafka
 * Validates pagination, IDs, and other common fields
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import Joi from 'joi';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const commonSchemas = {
  pagination: Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(1)
      .messages({
        'number.integer': 'Page must be an integer',
        'number.min': 'Page must be at least 1',
      }),
    limit: Joi.number()
      .integer()
      .min(1)
      .max(100)
      .default(20)
      .messages({
        'number.integer': 'Limit must be an integer',
        'number.min': 'Limit must be at least 1',
        'number.max': 'Limit must not exceed 100',
      }),
  }),

  uuid: Joi.object({
    id: Joi.string()
      .uuid({ version: 'uuidv4' })
      .required()
      .messages({
        'string.uuid': 'Invalid UUID format',
        'any.required': 'ID is required',
      }),
  }),

  ipAddress: Joi.object({
    ipAddress: Joi.string().ip().required().messages({
      'string.ip': 'Invalid IP address',
      'any.required': 'IP address is required',
    }),
  }),
};

/**
 * Validates common inputs
 * @param {string} schemaName - Schema to use (pagination, uuid, ipAddress)
 * @returns {Function} Express middleware
 */
function validateCommon(schemaName) {
  return async (req, res, next) => {
    try {
      const schema = commonSchemas[schemaName];
      if (!schema) {
        throw new Error('Invalid schema name');
      }

      const source = schemaName === 'pagination' ? req.query : req.body;
      await schema.validateAsync(source, { abortEarly: false });
      LoggerUtil.info('Common validation passed', { schema: schemaName });
      next();
    } catch (error) {
      LoggerUtil.error('Common validation failed', { schema: schemaName, error: error.message });
      
      // Log validation failure audit event
      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: null,
          action: `COMMON_VALIDATION_FAILED_${schemaName.toUpperCase()}`,
          ipAddress: req.body.ipAddress || req.query.ipAddress || 'unknown',
          status: 'ERROR',
          severity: 'MEDIUM',
          timestamp: new Date().toISOString(),
          metadata: { error: error.message },
        });
      } catch (auditError) {
        LoggerUtil.error('Failed to log common validation error', { error: auditError.message });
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

export default validateCommon;
 