
// /**
//  * mfa.routes.js
//  * Professional-level MFA routes for auth-service-phase3-kafka
//  * Handles MFA setup and verification
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import express from 'express';
// import MFAController from '../../controllers/mfa.controller.js';
// import AuthEmitter from '../../events/emitters/auth.emitter.js';
// import RateLimiter from '../../middleware/rateLimiter.middleware.js';
// import { validateMFASetup, validateMFAVerify } from '../../middleware/validation.middleware.js';
// import LoggerUtil from '../../utils/logger.util.js';

// const router = express.Router();

// /**
//  * @route POST /api/v1/mfa/setup
//  * @desc Set up MFA for user
//  * @access Private
//  */
// router.post('/setup', RateLimiter.limit(3, 1800), validateMFASetup, async (req, res, next) => {
//   try {
//     const { userId, method, ipAddress } = req.body;
//     const result = await MFAController.setupMFA(userId, method);

//     await AuthEmitter.emitAuthEvent(userId, 'MFA_SETUP', ipAddress, { method });
//     LoggerUtil.info('MFA setup successful', { userId, method });

//     res.status(200).json(result);
//   } catch (error) {
//     LoggerUtil.error('MFA setup failed', { userId: req.body.userId, error: error.message });
//     next(error);
//   }
// });

// /**
//  * @route POST /api/v1/mfa/verify
//  * @desc Verify MFA code
//  * @access Private
//  */
// router.post('/verify', RateLimiter.limit(5, 300), validateMFAVerify, async (req, res, next) => {
//   try {
//     const { userId, code, ipAddress } = req.body;
//     const result = await MFAController.verifyMFA(userId, code);

//     await AuthEmitter.emitAuthEvent(userId, 'MFA_VERIFIED', ipAddress, { code });
//     LoggerUtil.info('MFA verification successful', { userId });

//     res.status(200).json(result);
//   } catch (error) {
//     LoggerUtil.error('MFA verification failed', { userId: req.body.userId, error: error.message });
//     next(error);
//   }
// });

// export default router;



/**
 * mfa.routes.js
 * Professional-level MFA routes for auth-service-phase3-kafka
 * Handles MFA setup and verification
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import MFAController from '../../controllers/mfa.controller.js';
import AuthEmitter from '../../events/emitters/auth.emitter.js';
import  authMiddleware  from '../../middleware/auth.middleware.js';
import  rateLimitMiddleware  from '../../middleware/rateLimit.middleware.js';
import  validationMiddleware  from '../../middleware/validation.middleware.js';
import  auditMiddleware  from '../../middleware/audit.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';
import { mfaSetupSchema, mfaVerifySchema, mfaDisableSchema, mfaBackupCodesSchema } from '../../validators/mfa.validator.js';
import {
  recordMfaAttempt,
  incrementAuthFailure
} from '../../observability/metrics/custom-metrics.js';

// Initialize logger instance
const logger = new LoggerUtil();

const router = express.Router();

// Apply authentication middleware to all MFA routes
router.use(authMiddleware);
router.use(auditMiddleware);

/**
 * @route POST /api/v1/mfa/setup
 * @desc Set up MFA for user
 * @access Private (Authenticated users only)
 */
router.post(
  '/setup',
  rateLimitMiddleware({ max: 3, windowMs: 30 * 60 * 1000 }), // 3 attempts per 30 minutes
  validationMiddleware(mfaSetupSchema),
  async (req, res, next) => {
    try {
      const { method, phoneNumber, email } = req.body;
      const userId = req.user.id; // From auth middleware
      const ipAddress = req.ip || req.connection.remoteAddress;

      // Setup MFA
      const result = await MFAController.setupMFA({
        userId,
        method,
        phoneNumber,
        email,
        userAgent: req.get('user-agent')
      });

      // Emit event
      await AuthEmitter.emitAuthEvent({
        userId,
        action: 'MFA_SETUP_INITIATED',
        ipAddress,
        metadata: {
          method,
          sessionId: req.sessionId
        }
      });

      // Log success
      logger.info('MFA setup initiated', {
        userId,
        method,
        ipAddress,
        sessionId: req.sessionId
      });

      res.status(200).json({
        success: true,
        data: result,
        message: 'MFA setup initiated successfully'
      });
    } catch (error) {
      logger.error('MFA setup failed', {
        userId: req.user?.id,
        method: req.body.method,
        error: error.message,
        stack: error.stack
      });

      // Record failure metric
      recordMfaAttempt(req.body.method, 'failure');

      next(error);
    }
  }
);

/**
 * @route POST /api/v1/mfa/verify
 * @desc Verify MFA code
 * @access Private (Authenticated users only)
 */
router.post(
  '/verify',
  rateLimitMiddleware({ max: 5, windowMs: 5 * 60 * 1000 }), // 5 attempts per 5 minutes
  validationMiddleware(mfaVerifySchema),
  async (req, res, next) => {
    try {
      const { code, backupCode } = req.body;
      const userId = req.user.id;
      const ipAddress = req.ip || req.connection.remoteAddress;

      // Verify MFA
      const result = await MFAController.verifyMFA({
        userId,
        code,
        backupCode,
        ipAddress,
        userAgent: req.get('user-agent')
      });

      // Emit success event
      await AuthEmitter.emitAuthEvent({
        userId,
        action: 'MFA_VERIFIED',
        ipAddress,
        metadata: {
          method: result.method,
          usedBackupCode: !!backupCode,
          sessionId: req.sessionId
        }
      });

      // Record success metric
      recordMfaAttempt(result.method, 'success');

      logger.info('MFA verification successful', {
        userId,
        method: result.method,
        ipAddress,
        sessionId: req.sessionId
      });

      res.status(200).json({
        success: true,
        data: {
          verified: true,
          accessToken: result.accessToken,
          refreshToken: result.refreshToken,
          expiresIn: result.expiresIn
        },
        message: 'MFA verification successful'
      });
    } catch (error) {
      const userId = req.user?.id;

      logger.error('MFA verification failed', {
        userId,
        error: error.message,
        ipAddress: req.ip
      });

      // Emit failure event
      if (userId) {
        await AuthEmitter.emitAuthEvent({
          userId,
          action: 'MFA_VERIFICATION_FAILED',
          ipAddress: req.ip || req.connection.remoteAddress,
          metadata: {
            error: error.message,
            sessionId: req.sessionId
          }
        });
      }

      // Record failure metrics
      recordMfaAttempt('unknown', 'failure');
      incrementAuthFailure('mfa_verification');

      next(error);
    }
  }
);

/**
 * @route POST /api/v1/mfa/disable
 * @desc Disable MFA for user
 * @access Private (Authenticated users only)
 */
router.post(
  '/disable',
  rateLimitMiddleware({ max: 3, windowMs: 60 * 60 * 1000 }), // 3 attempts per hour
  validationMiddleware(mfaDisableSchema),
  async (req, res, next) => {
    try {
      const { password } = req.body;
      const userId = req.user.id;
      const ipAddress = req.ip || req.connection.remoteAddress;

      // Disable MFA
      await MFAController.disableMFA({
        userId,
        password,
        ipAddress
      });

      // Emit event
      await AuthEmitter.emitAuthEvent({
        userId,
        action: 'MFA_DISABLED',
        ipAddress,
        metadata: {
          sessionId: req.sessionId
        }
      });

      logger.info('MFA disabled', {
        userId,
        ipAddress
      });

      res.status(200).json({
        success: true,
        message: 'MFA has been disabled successfully'
      });
    } catch (error) {
      logger.error('MFA disable failed', {
        userId: req.user?.id,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/mfa/backup-codes
 * @desc Generate new backup codes
 * @access Private (Authenticated users only)
 */
router.get(
  '/backup-codes',
  rateLimitMiddleware({ max: 3, windowMs: 24 * 60 * 60 * 1000 }), // 3 times per day
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const ipAddress = req.ip || req.connection.remoteAddress;

      // Generate backup codes
      const backupCodes = await MFAController.generateBackupCodes(userId);

      // Emit event
      await AuthEmitter.emitAuthEvent({
        userId,
        action: 'MFA_BACKUP_CODES_GENERATED',
        ipAddress,
        metadata: {
          count: backupCodes.length,
          sessionId: req.sessionId
        }
      });

      logger.info('Backup codes generated', {
        userId,
        count: backupCodes.length
      });

      res.status(200).json({
        success: true,
        data: {
          backupCodes,
          generatedAt: new Date().toISOString()
        },
        message: 'Backup codes generated successfully. Please save them securely.'
      });
    } catch (error) {
      logger.error('Backup codes generation failed', {
        userId: req.user?.id,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/mfa/status
 * @desc Get MFA status for user
 * @access Private (Authenticated users only)
 */
router.get(
  '/status',
  async (req, res, next) => {
    try {
      const userId = req.user.id;

      // Get MFA status
      const status = await MFAController.getMFAStatus(userId);

      logger.info('MFA status retrieved', {
        userId,
        enabled: status.enabled
      });

      res.status(200).json({
        success: true,
        data: status
      });
    } catch (error) {
      logger.error('Failed to get MFA status', {
        userId: req.user?.id,
        error: error.message
      });
      next(error);
    }
  }
);

export default router;
