
/**
 * oauth.routes.js
 * Professional-level OAuth routes for auth-service-phase3-kafka
 * Handles social login (e.g., Google, GitHub)
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import OAuthController from '../../controllers/oauth.controller.js';
import AuthEmitter from '../../events/emitters/auth.emitter.js';
import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
import { validateOAuthLogin } from '../../middleware/validation.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';

const router = express.Router();

/**
 * @route GET /api/v1/oauth/:provider
 * @desc Initiate OAuth login with provider
 * @access Public
 */
 
router.get(
  '/:provider',
  rateLimitMiddleware({ maxRequests: 5, windowMs: 900000 }), // 5 requests per 15 minutes
  validateOAuthLogin,
  async (req, res, next) => {
    try {
      const { provider } = req.params;
      const { ipAddress } = req.query;
      const redirectUrl = await OAuthController.initiateOAuth(provider);

      await AuthEmitter.emitAuthEvent(null, 'OAUTH_INITIATED', ipAddress, { provider });
      LoggerUtil.info('OAuth login initiated', { provider });

      res.redirect(redirectUrl);
    } catch (error) {
      LoggerUtil.error('OAuth login initiation failed', { provider: req.params.provider, error: error.message });
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/oauth/:provider/callback
 * @desc Handle OAuth callback
 * @access Public
 */
 
router.get(
  '/:provider/callback',
  rateLimitMiddleware({ maxRequests: 5, windowMs: 900000 }), // 5 requests per 15 minutes
  async (req, res, next) => {
    try {
      const { provider } = req.params;
      const { code, state, ipAddress } = req.query;

      const result = await OAuthController.handleCallback(provider, code, state);

      await AuthEmitter.emitAuthEvent(result.userId, 'OAUTH_SUCCESS', ipAddress, { provider });
      LoggerUtil.info('OAuth callback successful', { provider, userId: result.userId });

      res.status(200).json({ token: result.token, userId: result.userId });
    } catch (error) {
      LoggerUtil.error('OAuth callback failed', { provider: req.params.provider, error: error.message });
      next(error);
    }
  }
);


export default router;
