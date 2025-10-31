 
/**
 * validator.util.js
 * Professional-level validation utility for auth-service-phase3-kafka
 * Provides Joi-based input validation helpers
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import Joi from 'joi';
import logger from './logger.util.js';
import { AuditLog } from '../models/index.js';

class ValidatorUtil {
  // Base schemas
  static schemas = {
    userId: Joi.string().uuid().required().messages({
      'string.uuid': 'Invalid user ID format',
      'any.required': 'User ID is required',
    }),
    email: Joi.string().email({ tlds: { allow: false } }).max(255).required().messages({
      'string.email': 'Invalid email format',
      'string.max': 'Email must be less than 255 characters',
      'any.required': 'Email is required',
    }),
    password: Joi.string()
      .min(8)
      .pattern(/^(?=.*[A-Z])(?=.*[0-9]).*$/)
      .required()
      .messages({
        'string.min': 'Password must be at least 8 characters',
        'string.pattern.base': 'Password must contain an uppercase letter and a number',
        'any.required': 'Password is required',
      }),
    deviceId: Joi.string().uuid().required().messages({
      'string.uuid': 'Invalid device ID format',
      'any.required': 'Device ID is required',
    }),
    ipAddress: Joi.string().ip({ version: ['ipv4', 'ipv6'] }).required().messages({
      'string.ip': 'Invalid IP address format',
      'any.required': 'IP address is required',
    }),
    notificationId: Joi.string().pattern(/^notif_\d+_\w+$/).required().messages({
      'string.pattern.base': 'Invalid notification ID format',
      'any.required': 'Notification ID is required',
    }),
  };

  // Validate input
  static async validate(data, schema, userId = null, ipAddress = null) {
    try {
      const result = await schema.validateAsync(data, { abortEarly: false, stripUnknown: true });
      return { isValid: true, data: result };
    } catch (error) {
      const details = error.details.map((d) => d.message).join('; ');
      logger.error('Validation failed', { error: details, userId, ipAddress });

      await AuditLog.logAction({
        userId,
        action: 'VALIDATION_FAILED',
        ipAddress: ipAddress || 'unknown',
        status: 'FAILED',
        severity: 'MEDIUM',
        metadata: { error: details, input: JSON.stringify(data) },
      });

      return { isValid: false, errors: error.details.map((d) => d.message) };
    }
  }

  // Validate user registration data
  static async validateUserRegistration(data, ipAddress) {
    const schema = Joi.object({
      email: this.schemas.email,
      password: this.schemas.password,
      firstName: Joi.string().max(50).required(),
      lastName: Joi.string().max(50).required(),
    });
    return this.validate(data, schema, null, ipAddress);
  }

  // Validate login data
  static async validateLogin(data, ipAddress) {
    const schema = Joi.object({
      email: this.schemas.email,
      password: this.schemas.password,
      deviceId: this.schemas.deviceId,
    });
    return this.validate(data, schema, null, ipAddress);
  }

  // Validate notification data
  static async validateNotification(data, userId, ipAddress) {
    const schema = Joi.object({
      userId: this.schemas.userId,
      type: Joi.string()
        .valid('info', 'success', 'warning', 'error', 'marketing', 'system')
        .default('info'),
      title: Joi.string().max(50).required(),
      body: Joi.string().max(150).required(),
      channels: Joi.array()
        .items(Joi.string().valid('web', 'mobile', 'email', 'sms'))
        .default(['web']),
      priority: Joi.string().valid('low', 'normal', 'high', 'urgent').default('normal'),
      scheduledAt: Joi.date().iso().optional(),
    });
    return this.validate(data, schema, userId, ipAddress);
  }
}

export default ValidatorUtil;
 