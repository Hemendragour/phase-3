
// /**
//  * password.routes.js
//  * Professional-level password operation routes for auth-service-phase3-kafka
//  * Handles password reset and update
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import express from 'express';
// import PasswordController from '../../controllers/password.controller.js';
// import NotificationProducer from '../../kafka/producers/notification.producer.js';
// import RateLimiter from '../../middleware/rateLimiter.middleware.js';
// import { validatePasswordReset, validatePasswordUpdate } from '../../middleware/validation.middleware.js';
// import LoggerUtil from '../../utils/logger.util.js';
// import { v4 as uuidv4 } from 'uuid';

// const router = express.Router();

// /**
//  * @route POST /api/v1/password/reset
//  * @desc Request password reset
//  * @access Public
//  */
// router.post('/reset', RateLimiter.limit(3, 3600), validatePasswordReset, async (req, res, next) => {
//   try {
//     const { email, ipAddress } = req.body;
//     const resetToken = await PasswordController.requestReset(email);

//     await NotificationProducer.connect();
//     await NotificationProducer.sendNotificationEvent({
//       notificationId: uuidv4(),
//       userId: email,
//       channels: ['email'],
//       template: 'password-reset',
//       data: { resetToken, timestamp: new Date().toISOString() },
//     });

//     LoggerUtil.info('Password reset requested', { email });
//     res.status(200).json({ message: 'Reset token sent' });
//   } catch (error) {
//     LoggerUtil.error('Password reset request failed', { email: req.body.email, error: error.message });
//     next(error);
//   } finally {
//     await NotificationProducer.disconnect().catch((err) =>
//       LoggerUtil.error('Producer disconnect failed', { error: err.message })
//     );
//   }
// });

// /**
//  * @route POST /api/v1/password/update
//  * @desc Update password with reset token
//  * @access Public
//  */
// router.post('/update', RateLimiter.limit(5, 900), validatePasswordUpdate, async (req, res, next) => {
//   try {
//     const { resetToken, newPassword, ipAddress } = req.body;
//     const userId = await PasswordController.updatePassword(resetToken, newPassword);

//     await NotificationProducer.connect();
//     await NotificationProducer.sendNotificationEvent({
//       notificationId: uuidv4(),
//       userId,
//       channels: ['email'],
//       template: 'password-updated',
//       data: { timestamp: new Date().toISOString() },
//     });

//     LoggerUtil.info('Password updated successfully', { userId });
//     res.status(200).json({ message: 'Password updated' });
//   } catch (error) {
//     LoggerUtil.error('Password update failed', { error: error.message });
//     next(error);
//   } finally {
//     await NotificationProducer.disconnect().catch((err) =>
//       LoggerUtil.error('Producer disconnect failed', { error: err.message })
//     );
//   }
// });

// export default router;



/**
 * password.routes.js
 * Professional-level password operation routes for auth-service-phase3-kafka
 * Handles password reset and update
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import PasswordController from '../../controllers/password.controller.js';
import NotificationProducer from '../../kafka/producers/notification.producer.js';
import authMiddleware from '../../middleware/auth.middleware.js';
import  rateLimitMiddleware  from '../../middleware/rateLimit.middleware.js';
import  validationMiddleware  from '../../middleware/validation.middleware.js';
import auditMiddleware from '../../middleware/audit.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';
import {
  passwordResetRequestSchema,
  passwordResetSchema,
  passwordChangeSchema,
  validatePasswordStrengthSchema
} from '../../validators/auth.validator.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { recordPasswordReset } from '../../observability/metrics/custom-metrics.js';
import { v4 as uuidv4 } from 'uuid';

// Initialize logger instance
const logger = new LoggerUtil();

const router = express.Router();

// Apply audit middleware to all routes
router.use(auditMiddleware);

/**
 * @route POST /api/v1/password/reset-request
 * @desc Request password reset
 * @access Public
 */
router.post(
  '/reset-request',
  rateLimitMiddleware({ max: 3, windowMs: 60 * 60 * 1000 }), // 3 attempts per hour
  validationMiddleware(passwordResetRequestSchema),
  async (req, res, next) => {
    let notificationProducerConnected = false;
    let auditProducerConnected = false;

    try {
      const { email } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress;
      const userAgent = req.get('user-agent');

      // Request password reset
      const { resetToken, userId, expiresAt } = await PasswordController.requestPasswordReset({
        email,
        ipAddress,
        userAgent
      });

      // Connect to notification producer
      await NotificationProducer.connect();
      notificationProducerConnected = true;

      // Send reset email
      await NotificationProducer.sendNotificationEvent({
        notificationId: uuidv4(),
        userId,
        channels: ['email'],
        template: 'password-reset',
        priority: 'high',
        data: {
          resetToken,
          email,
          expiresAt,
          resetLink: `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`,
          timestamp: new Date().toISOString()
        },
      });

      // Audit log
      await AuditProducer.connect();
      auditProducerConnected = true;

      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId,
        action: 'PASSWORD_RESET_REQUESTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        timestamp: new Date().toISOString(),
        metadata: {
          email,
          userAgent,
          expiresAt
        },
      });

      // Record metric
      recordPasswordReset('initiated');

      logger.info('Password reset requested', {
        email,
        userId,
        ipAddress
      });

      res.status(200).json({
        success: true,
        message: 'If the email exists in our system, a password reset link has been sent.',
        data: {
          email,
          // Don't expose whether email exists or not
        }
      });
    } catch (error) {
      logger.error('Password reset request failed', {
        email: req.body.email,
        error: error.message,
        stack: error.stack
      });

      // Record failure metric
      recordPasswordReset('failed');

      // Don't expose whether email exists or not
      res.status(200).json({
        success: true,
        message: 'If the email exists in our system, a password reset link has been sent.',
        data: {
          email: req.body.email
        }
      });
    } finally {
      // Cleanup connections
      if (notificationProducerConnected) {
        await NotificationProducer.disconnect().catch((err) =>
          logger.error('Notification producer disconnect failed', { error: err.message })
        );
      }
      if (auditProducerConnected) {
        await AuditProducer.disconnect().catch((err) =>
          logger.error('Audit producer disconnect failed', { error: err.message })
        );
      }
    }
  }
);

/**
 * @route POST /api/v1/password/reset
 * @desc Reset password with token
 * @access Public
 */
router.post(
  '/reset',
  rateLimitMiddleware({ max: 5, windowMs: 15 * 60 * 1000 }), // 5 attempts per 15 minutes
  validationMiddleware(passwordResetSchema),
  async (req, res, next) => {
    let notificationProducerConnected = false;
    let auditProducerConnected = false;

    try {
      const { token, newPassword } = req.body;
      const ipAddress = req.ip || req.connection.remoteAddress;
      const userAgent = req.get('user-agent');

      // Reset password
      const { userId, email } = await PasswordController.resetPassword({
        token,
        newPassword,
        ipAddress,
        userAgent
      });

      // Connect to notification producer
      await NotificationProducer.connect();
      notificationProducerConnected = true;

      // Send confirmation email
      await NotificationProducer.sendNotificationEvent({
        notificationId: uuidv4(),
        userId,
        channels: ['email'],
        template: 'password-reset-success',
        priority: 'high',
        data: {
          email,
          timestamp: new Date().toISOString(),
          ipAddress,
          userAgent
        },
      });

      // Audit log
      await AuditProducer.connect();
      auditProducerConnected = true;

      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId,
        action: 'PASSWORD_RESET_COMPLETED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        timestamp: new Date().toISOString(),
        metadata: {
          email,
          userAgent
        },
      });

      // Record metric
      recordPasswordReset('completed');

      logger.info('Password reset successfully', {
        userId,
        email,
        ipAddress
      });

      res.status(200).json({
        success: true,
        message: 'Password has been reset successfully. Please login with your new password.',
        data: {}
      });
    } catch (error) {
      logger.error('Password reset failed', {
        error: error.message,
        stack: error.stack,
        ipAddress: req.ip
      });

      // Record failure metric
      recordPasswordReset('failed');

      next(error);
    } finally {
      // Cleanup connections
      if (notificationProducerConnected) {
        await NotificationProducer.disconnect().catch((err) =>
          logger.error('Notification producer disconnect failed', { error: err.message })
        );
      }
      if (auditProducerConnected) {
        await AuditProducer.disconnect().catch((err) =>
          logger.error('Audit producer disconnect failed', { error: err.message })
        );
      }
    }
  }
);

/**
 * @route POST /api/v1/password/change
 * @desc Change password for authenticated user
 * @access Private
 */
router.post(
  '/change',
  authMiddleware,
  rateLimitMiddleware({ max: 5, windowMs: 30 * 60 * 1000 }), // 5 attempts per 30 minutes
  validationMiddleware(passwordChangeSchema),
  async (req, res, next) => {
    let notificationProducerConnected = false;
    let auditProducerConnected = false;

    try {
      const { currentPassword, newPassword } = req.body;
      const userId = req.user.id;
      const email = req.user.email;
      const ipAddress = req.ip || req.connection.remoteAddress;
      const userAgent = req.get('user-agent');

      // Change password
      await PasswordController.changePassword({
        userId,
        currentPassword,
        newPassword,
        ipAddress,
        userAgent
      });

      // Connect to notification producer
      await NotificationProducer.connect();
      notificationProducerConnected = true;

      // Send confirmation email
      await NotificationProducer.sendNotificationEvent({
        notificationId: uuidv4(),
        userId,
        channels: ['email'],
        template: 'password-changed',
        priority: 'high',
        data: {
          email,
          timestamp: new Date().toISOString(),
          ipAddress,
          userAgent
        },
      });

      // Audit log
      await AuditProducer.connect();
      auditProducerConnected = true;

      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId,
        action: 'PASSWORD_CHANGED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        timestamp: new Date().toISOString(),
        metadata: {
          email,
          userAgent,
          sessionId: req.sessionId
        },
      });

      logger.info('Password changed successfully', {
        userId,
        email,
        ipAddress
      });

      res.status(200).json({
        success: true,
        message: 'Password has been changed successfully.',
        data: {}
      });
    } catch (error) {
      logger.error('Password change failed', {
        userId: req.user?.id,
        error: error.message,
        stack: error.stack
      });

      next(error);
    } finally {
      // Cleanup connections
      if (notificationProducerConnected) {
        await NotificationProducer.disconnect().catch((err) =>
          logger.error('Notification producer disconnect failed', { error: err.message })
        );
      }
      if (auditProducerConnected) {
        await AuditProducer.disconnect().catch((err) =>
          logger.error('Audit producer disconnect failed', { error: err.message })
        );
      }
    }
  }
);

/**
 * @route POST /api/v1/password/validate
 * @desc Validate password strength
 * @access Public
 */
router.post(
  '/validate',
  validationMiddleware(validatePasswordStrengthSchema),
  async (req, res, next) => {
    try {
      const { password } = req.body;

      // Validate password strength
      const validation = await PasswordController.validatePasswordStrength(password);

      logger.info('Password strength validated', {
        isValid: validation.isValid,
        score: validation.score
      });

      res.status(200).json({
        success: true,
        data: validation
      });
    } catch (error) {
      logger.error('Password validation failed', {
        error: error.message
      });

      next(error);
    }
  }
);

export default router;
