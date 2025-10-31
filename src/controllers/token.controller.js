 
/**
 * token.controller.js
 * Professional-level token controller for auth-service-phase3-kafka
 * Handles JWT generation and refresh
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import TokenService from '../services/token.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import CacheUtil from '../utils/cache.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import securityConfig from '../config/security/security.config.js';
import { AuditLog } from '../models/index.js';

class TokenController {
  // Refresh access token
  static async refreshAccessToken(req, res) {
    const { refreshToken } = req.body;
    const ipAddress = req.ip;

    try {
      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { refreshToken },
        schema.object({
          refreshToken: schema.string().required(),
        }),
        null,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Rate limit token refresh
      const rateLimitKey = `${rateLimitConfig.global.redisPrefix}:refresh:${ipAddress}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.global.windowMs / 1000);
      if (attempts > rateLimitConfig.global.maxRequests) {
        await AuditLog.logAction({
          userId: null,
          action: 'TOKEN_REFRESH_BLOCKED',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { attempts },
        });
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many token refresh attempts. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Refresh token
      const tokenResult = await TokenService.refreshAccessToken(refreshToken, ipAddress);
      if (!tokenResult.success) {
        await AuditLog.logAction({
          userId: null,
          action: 'TOKEN_REFRESH_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { error: tokenResult.error },
        });
        return res.status(401).json(ResponseUtil.unauthorized(tokenResult.error));
      }

      // Update session cookie
      res.cookie('session', tokenResult.sessionId, {
        httpOnly: true,
        secure: securityConfig.session.secure,
        sameSite: securityConfig.session.sameSite,
        maxAge: securityConfig.session.maxAge,
      });

      await KafkaUtil.sendAuditEvent({
        userId: tokenResult.userId,
        action: 'TOKEN_REFRESH_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { userId: tokenResult.userId },
      });

      LoggerUtil.info('Token refreshed successfully', { userId: tokenResult.userId, ipAddress });

      return res.status(200).json(
        ResponseUtil.success({
          accessToken: tokenResult.accessToken,
          refreshToken: tokenResult.refreshToken,
        }, 'Token refreshed successfully')
      );
    } catch (error) {
      LoggerUtil.error('Token refresh failed', { error: error.message, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Revoke refresh token
  static async revokeToken(req, res) {
    const { userId } = req.user; // From auth middleware
    const { refreshToken } = req.body;
    const ipAddress = req.ip;

    try {
      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { refreshToken },
        schema.object({
          refreshToken: schema.string().required(),
        }),
        userId,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Revoke token
      await TokenService.revokeRefreshToken(userId, refreshToken, ipAddress);

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'TOKEN_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { userId },
      });

      LoggerUtil.info('Token revoked successfully', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'Token revoked successfully'));
    } catch (error) {
      LoggerUtil.error('Token revocation failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }
}

export default TokenController;
 
