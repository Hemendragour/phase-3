
/**
 * oauth.controller.js
 * Professional-level OAuth controller for auth-service-phase3-kafka
 * Handles Google, Facebook, GitHub login
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import OAuthService from '../services/oauth.service.js';
import TokenService from '../services/token.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import CacheUtil from '../utils/cache.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import oauthConfig from '../config/auth/oauth.config.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import securityConfig from '../config/security/security.config.js';
import { AuditLog } from '../models/index.js';

class OAuthController {
    // Initiate OAuth login
    static async initiateOAuth(req, res) {
        const { provider } = req.params; // 'google', 'facebook', 'github'
        const ipAddress = req.ip;

        try {
            // Validate provider
            const schema = ValidatorUtil.schemas;
            const validation = await ValidatorUtil.validate(
                { provider },
                schema.object({
                    provider: schema.string().valid('google', 'facebook', 'github').required(),
                }),
                null,
                ipAddress
            );
            if (!validation.isValid) {
                return res.status(400).json(ResponseUtil.validationError(validation.errors));
            }

            // Rate limit OAuth initiation
            const rateLimitKey = `${rateLimitConfig.global.redisPrefix}:oauth:${provider}:${ipAddress}`;
            const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.global.windowMs / 1000);
            if (attempts > rateLimitConfig.global.maxRequests) {
                await AuditLog.logAction({
                    userId: null,
                    action: 'OAUTH_INIT_BLOCKED',
                    ipAddress,
                    status: 'FAILED',
                    severity: 'HIGH',
                    metadata: { provider, attempts },
                });
                return res
                    .status(429)
                    .json(
                        ResponseUtil.error(
                            'Too many OAuth initiation attempts. Please try again later.',
                            429,
                            ['Rate limit exceeded']
                        )
                    );
            }

            // Get OAuth authorization URL
            const authUrl = await OAuthService.getAuthorizationUrl(provider);
            LoggerUtil.info('OAuth authorization initiated', { provider, ipAddress });

            return res.status(200).json(ResponseUtil.success({ authUrl }, 'OAuth authorization URL generated'));
        } catch (error) {
            LoggerUtil.error('OAuth initiation failed', { error: error.message, provider, ipAddress });
            return res.status(500).json(ResponseUtil.error('Internal server error'));
        }
    }

    // Handle OAuth callback
    static async handleOAuthCallback(req, res) {
        const { provider, code, state } = req.query;
        const ipAddress = req.ip;

        try {
            // Validate input
            const schema = ValidatorUtil.schemas;
            const validation = await ValidatorUtil.validate(
                { provider, code, state },
                schema.object({
                    provider: schema.string().valid('google', 'facebook', 'github').required(),
                    code: schema.string().required(),
                    state: schema.string().optional(),
                }),
                null,
                ipAddress
            );
            if (!validation.isValid) {
                return res.status(400).json(ResponseUtil.validationError(validation.errors));
            }

            // Exchange code for tokens
            const oauthResult = await OAuthService.handleCallback(provider, code, state, ipAddress);
            if (!oauthResult.success) {
                await AuditLog.logAction({
                    userId: null,
                    action: 'OAUTH_CALLBACK_FAILED',
                    ipAddress,
                    status: 'FAILED',
                    severity: 'MEDIUM',
                    metadata: { provider, error: oauthResult.error },
                });
                return res.status(401).json(ResponseUtil.unauthorized(oauthResult.error));
            }

            // Generate JWT tokens
            const tokenResult = await TokenService.generateTokens(oauthResult.userId, ipAddress);
            if (!tokenResult.success) {
                return res.status(500).json(ResponseUtil.error('Failed to generate tokens'));
            }

            // Set session cookie
            res.cookie('session', tokenResult.sessionId, {
                httpOnly: true,
                secure: securityConfig.session.secure,
                sameSite: securityConfig.session.sameSite,
                maxAge: securityConfig.session.maxAge,
            });

            await KafkaUtil.sendAuditEvent({
                userId: oauthResult.userId,
                action: 'OAUTH_LOGIN_SUCCESS',
                ipAddress,
                status: 'SUCCESS',
                severity: 'LOW',
                metadata: { provider, userId: oauthResult.userId },
            });

            LoggerUtil.info('OAuth login successful', { provider, userId: oauthResult.userId, ipAddress });

            return res.status(200).json(
                ResponseUtil.success({
                    accessToken: tokenResult.accessToken,
                    refreshToken: tokenResult.refreshToken,
                    userId: oauthResult.userId,
                }, 'OAuth login successful')
            );
        } catch (error) {
            LoggerUtil.error('OAuth callback failed', { error: error.message, provider, ipAddress });
            return res.status(500).json(ResponseUtil.error('Internal server error'));
        }
    }
}

export default OAuthController;
