 
/**
 * rateLimit.policies.js
 * Professional-level endpoint-specific rate limiting policies for auth-service-phase3-kafka
 * Defines per-endpoint rate limits
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  '/auth/login': {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,
    redisPrefix: 'rate_limit_auth_login',
    lockoutDuration: 30 * 60 * 1000, // 30 minutes
  },
  '/auth/register': {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 3,
    redisPrefix: 'rate_limit_auth_register',
  },
  '/auth/mfa/verify': {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,
    redisPrefix: 'rate_limit_mfa_verify',
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
  },
  '/notification/send': {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 10,
    redisPrefix: 'rate_limit_notification_send',
  },
  '/oauth/authorize': {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 10,
    redisPrefix: 'rate_limit_oauth_authorize',
  },
  '/oauth/token': {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 10,
    redisPrefix: 'rate_limit_oauth_token',
  },
};
 
