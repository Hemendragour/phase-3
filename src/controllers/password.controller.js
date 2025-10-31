 
/**
 * password.controller.js
 * Professional-level password controller for auth-service-phase3-kafka
 * Handles password reset and change
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import UserService from '../services/user.service.js';
// import NotificationService from '../services/notification.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import CacheUtil from '../utils/cache.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import { AuditLog } from '../models/index.js';

class PasswordController {
  // Request password reset
  static async requestPasswordReset(req, res) {
    const { email } = req.body;
    const ipAddress = req.ip;

    try {
      // Rate limit password reset requests
      const rateLimitKey = `${rateLimitConfig.email.redisPrefix}:${email}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.email.windowMs / 1000);
      if (attempts > rateLimitConfig.email.maxRequests) {
        await AuditLog.logAction({
          userId: null,
          action: 'PASSWORD_RESET_REQUEST_BLOCKED',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { email, attempts },
        });
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many password reset requests. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { email },
        schema.object({
          email: schema.email,
        }),
        null,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Request password reset
      const resetResult = await UserService.requestPasswordReset(email, ipAddress);
      if (!resetResult.success) {
        return res.status(400).json(ResponseUtil.error(resetResult.error, 400));
      }

      // Send reset notification
      // await NotificationService.sendNotification(
      //   {
      //     userId: resetResult.userId,
      //     type: 'system',
      //     title: 'Password Reset Request',
      //     body: `Use this code to reset your password: ${resetResult.resetCode}`,
      //     channels: ['email'],
      //     priority: 'urgent',
      //   },
      //   ipAddress
      // );

      await KafkaUtil.sendAuditEvent({
        userId: resetResult.userId,
        action: 'PASSWORD_RESET_REQUESTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { email },
      });

      LoggerUtil.info('Password reset requested', { userId: resetResult.userId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'Password reset code sent'));
    } catch (error) {
      LoggerUtil.error('Password reset request failed', { error: error.message, email, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Reset password
  static async resetPassword(req, res) {
    const { email, resetCode, newPassword } = req.body;
    const ipAddress = req.ip;

    try {
      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { email, resetCode, newPassword },
        schema.object({
          email: schema.email,
          resetCode: schema.string().length(6).required(),
          newPassword: schema.password,
        }),
        null,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Reset password
      const resetResult = await UserService.resetPassword(email, resetCode, newPassword, ipAddress);
      if (!resetResult.success) {
        await AuditLog.logAction({
          userId: null,
          action: 'PASSWORD_RESET_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { email, error: resetResult.error },
        });
        return res.status(400).json(ResponseUtil.error(resetResult.error, 400));
      }

      await KafkaUtil.sendAuditEvent({
        userId: resetResult.userId,
        action: 'PASSWORD_RESET_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { email },
      });

      LoggerUtil.info('Password reset successful', { userId: resetResult.userId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'Password reset successful'));
    } catch (error) {
      LoggerUtil.error('Password reset failed', { error: error.message, email, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Change password
  static async changePassword(req, res) {
    const { userId } = req.user; // From auth middleware
    const { currentPassword, newPassword } = req.body;
    const ipAddress = req.ip;

    try {
      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { currentPassword, newPassword },
        schema.object({
          currentPassword: schema.password,
          newPassword: schema.password,
        }),
        userId,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Change password
      const changeResult = await UserService.changePassword(userId, currentPassword, newPassword, ipAddress);
      if (!changeResult.success) {
        await AuditLog.logAction({
          userId,
          action: 'PASSWORD_CHANGE_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { error: changeResult.error },
        });
        return res.status(400).json(ResponseUtil.error(changeResult.error, 400));
      }

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'PASSWORD_CHANGE_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { userId },
      });

      LoggerUtil.info('Password changed successfully', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'Password changed successfully'));
    } catch (error) {
      LoggerUtil.error('Password change failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }
}

export default PasswordController;
 
