 
/**
 * rateLimit.middleware.js
 * Professional-level rate limiting middleware for auth-service-phase3-kafka
 * Enforces rate limits using Redis
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import CacheUtil from '../utils/cache.util.js';
import ResponseUtil from '../utils/response.util.js';
import LoggerUtil from '../utils/logger.util.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import rateLimitPolicies from '../config/security/rateLimit.policies.js';
import { AuditLog } from '../models/index.js';

const rateLimitMiddleware = (options = {}) => async (req, res, next) => {
  const ipAddress = req.ip;
  const userId = req.user?.userId || null;
  const path = req.path;

  try {
    // Determine rate limit policy
    const policy = rateLimitPolicies[path] || options || rateLimitConfig.global;
    const rateLimitKey = `${policy.redisPrefix}:${userId || ipAddress}`;

    // Increment request count
    const requests = await CacheUtil.incr(rateLimitKey, policy.windowMs / 1000);
    if (requests > (policy.maxRequests || policy.maxAttempts)) {
      await AuditLog.logAction({
        userId,
        action: 'RATE_LIMIT_EXCEEDED',
        ipAddress,
        status: 'FAILED',
        severity: 'HIGH',
        metadata: { path, requests, limit: policy.maxRequests || policy.maxAttempts },
      });
      return res
        .status(429)
        .json(
          ResponseUtil.error(
            'Too many requests. Please try again later.',
            429,
            ['Rate limit exceeded']
          )
        );
    }

    // Set rate limit headers
    res.set({
      'X-RateLimit-Limit': policy.maxRequests || policy.maxAttempts,
      'X-RateLimit-Remaining': Math.max(0, (policy.maxRequests || policy.maxAttempts) - requests),
      'X-RateLimit-Reset': Math.ceil(Date.now() / 1000 + policy.windowMs / 1000),
    });

    LoggerUtil.info('Rate limit check passed', { userId, ipAddress, path, requests });
    next();
  } catch (error) {
    LoggerUtil.error('Rate limit check failed', { error: error.message, userId, ipAddress });
    return res.status(500).json(ResponseUtil.error('Internal server error'));
  }
};

export default rateLimitMiddleware;
 
