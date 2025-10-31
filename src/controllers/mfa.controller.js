
/**
 * mfa.controller.js
 * Professional-level MFA controller for auth-service-phase3-kafka
 * Handles MFA setup, verification, and disabling
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import MFAService from '../services/mfa.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import CacheUtil from '../utils/cache.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import securityConfig from '../config/security/security.config.js';
import { AuditLog } from '../models/index.js';

class MFAController {
    // Setup MFA
    static async setupMFA(req, res) {
        const { userId } = req.user; // From auth middleware
        const { method } = req.body; // 'totp', 'sms', 'email'
        const ipAddress = req.ip;

        try {
            // Rate limit MFA setup
            const rateLimitKey = `${rateLimitConfig.mfa.redisPrefix}:${userId}`;
            const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.mfa.windowMs / 1000);
            if (attempts > rateLimitConfig.mfa.maxAttempts) {
                await AuditLog.logAction({
                    userId,
                    action: 'MFA_SETUP_BLOCKED',
                    ipAddress,
                    status: 'FAILED',
                    severity: 'HIGH',
                    metadata: { attempts, method },
                });
                return res
                    .status(429)
                    .json(
                        ResponseUtil.error(
                            'Too many MFA setup attempts. Please try again later.',
                            429,
                            ['Rate limit exceeded']
                        )
                    );
            }

            // Validate input
            const schema = ValidatorUtil.schemas;
            const validation = await ValidatorUtil.validate(
                { method },
                schema.object({
                    method: schema.string().valid('totp', 'sms', 'email').required(),
                }),
                userId,
                ipAddress
            );
            if (!validation.isValid) {
                return res.status(400).json(ResponseUtil.validationError(validation.errors));
            }

            // Setup MFA
            const mfaResult = await MFAService.setupMFA(userId, method, ipAddress);
            if (!mfaResult.success) {
                return res.status(400).json(ResponseUtil.error(mfaResult.error, 400));
            }

            await KafkaUtil.sendAuditEvent({
                userId,
                action: 'MFA_SETUP_SUCCESS',
                ipAddress,
                status: 'SUCCESS',
                severity: 'LOW',
                metadata: { method },
            });

            LoggerUtil.info('MFA setup successful', { userId, method, ipAddress });

            return res.status(200).json(ResponseUtil.success(mfaResult, 'MFA setup successful'));
        } catch (error) {
            LoggerUtil.error('MFA setup failed', { error: error.message, userId, method, ipAddress });
            return res.status(500).json(ResponseUtil.error('Internal server error'));
        }
    }

    // Verify MFA
    static async verifyMFA(req, res) {
        const { userId } = req.user; // From auth middleware
        const { method, code } = req.body;
        const ipAddress = req.ip;

        try {
            // Rate limit MFA verification
            const rateLimitKey = `${rateLimitConfig.mfa.redisPrefix}:${userId}`;
            const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.mfa.windowMs / 1000);
            if (attempts > rateLimitConfig.mfa.maxAttempts) {
                await AuditLog.logAction({
                    userId,
                    action: 'MFA_VERIFY_BLOCKED',
                    ipAddress,
                    status: 'FAILED',
                    severity: 'HIGH',
                    metadata: { attempts, method },
                });
                return res
                    .status(429)
                    .json(
                        ResponseUtil.error(
                            'Too many MFA verification attempts. Please try again later.',
                            429,
                            ['Rate limit exceeded']
                        )
                    );
            }

            // Validate input
            const schema = ValidatorUtil.schemas;
            const validation = await ValidatorUtil.validate(
                { method, code },
                schema.object({
                    method: schema.string().valid('totp', 'sms', 'email').required(),
                    code: schema.string().length(6).required(),
                }),
                userId,
                ipAddress
            );
            if (!validation.isValid) {
                return res.status(400).json(ResponseUtil.validationError(validation.errors));
            }

            // Verify MFA
            const verifyResult = await MFAService.verifyMFA(userId, method, code, ipAddress);
            if (!verifyResult.success) {
                await AuditLog.logAction({
                    userId,
                    action: 'MFA_VERIFY_FAILED',
                    ipAddress,
                    status: 'FAILED',
                    severity: 'MEDIUM',
                    metadata: { method, error: verifyResult.error },
                });
                return res.status(401).json(ResponseUtil.unauthorized(verifyResult.error));
            }

            await KafkaUtil.sendAuditEvent({
                userId,
                action: 'MFA_VERIFY_SUCCESS',
                ipAddress,
                status: 'SUCCESS',
                severity: 'LOW',
                metadata: { method },
            });

            LoggerUtil.info('MFA verification successful', { userId, method, ipAddress });

            return res.status(200).json(ResponseUtil.success({}, 'MFA verified successfully'));
        } catch (error) {
            LoggerUtil.error('MFA verification failed', { error: error.message, userId, method, ipAddress });
            return res.status(500).json(ResponseUtil.error('Internal server error'));
        }
    }

    // Disable MFA
    static async disableMFA(req, res) {
        const { userId } = req.user; // From auth middleware
        const { method } = req.body;
        const ipAddress = req.ip;

        try {
            // Validate input
            const schema = ValidatorUtil.schemas;
            const validation = await ValidatorUtil.validate(
                { method },
                schema.object({
                    method: schema.string().valid('totp', 'sms', 'email').required(),
                }),
                userId,
                ipAddress
            );
            if (!validation.isValid) {
                return res.status(400).json(ResponseUtil.validationError(validation.errors));
            }

            // Disable MFA
            await MFAService.disableMFA(userId, method, ipAddress);

            await KafkaUtil.sendAuditEvent({
                userId,
                action: 'MFA_DISABLED',
                ipAddress,
                status: 'SUCCESS',
                severity: 'HIGH',
                metadata: { method },
            });

            LoggerUtil.info('MFA disabled successfully', { userId, method, ipAddress });

            return res.status(200).json(ResponseUtil.success({}, 'MFA disabled successfully'));
        } catch (error) {
            LoggerUtil.error('MFA disable failed', { error: error.message, userId, method, ipAddress });
            return res.status(500).json(ResponseUtil.error('Internal server error'));
        }
    }
}

export default MFAController;
