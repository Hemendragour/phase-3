
/**
 * token.routes.js
 * Professional-level token management routes for auth-service-phase3-kafka
 * Handles token refresh and revocation
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import TokenController from '../../controllers/token.controller.js';
import AuthEmitter from '../../events/emitters/auth.emitter.js';
import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
import { validateTokenRefresh, validateTokenRevoke } from '../../middleware/validation.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';

const router = express.Router();

/**
 * @route POST /api/v1/token/refresh
 * @desc Refresh access token
 * @access Private
 */
router.post('/refresh', rateLimitMiddleware({ maxRequests: 10, windowMs: 300 * 1000 }), validateTokenRefresh, async (req, res, next) => {
  try {
    const { refreshToken, ipAddress } = req.body;
    const result = await TokenController.refreshToken(refreshToken);

    await AuthEmitter.emitAuthEvent(result.userId, 'TOKEN_REFRESH_SUCCESS', ipAddress);
    LoggerUtil.info('Token refresh successful', { userId: result.userId });

    res.status(200).json({ token: result.token });
  } catch (error) {
    LoggerUtil.error('Token refresh failed', { error: error.message });
    next(error);
  }
});

/**
 * @route POST /api/v1/token/revoke
 * @desc Revoke refresh token
 * @access Private
 */
router.post('/revoke', rateLimitMiddleware({ maxRequests: 5, windowMs: 900 * 1000 }), validateTokenRevoke, async (req, res, next) => {
  try {
    const { refreshToken, userId, ipAddress } = req.body;
    await TokenController.revokeToken(refreshToken, userId);

    await AuthEmitter.emitAuthEvent(userId, 'TOKEN_REVOKED', ipAddress);
    LoggerUtil.info('Token revocation successful', { userId });

    res.status(200).json({ message: 'Token revoked' });
  } catch (error) {
    LoggerUtil.error('Token revocation failed', { userId: req.body.userId, error: error.message });
    next(error);
  }
});

export default router;
