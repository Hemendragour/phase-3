 
/**
 * rateLimit.config.js
 * Professional-level rate limiting configuration for auth-service-phase3-kafka
 * Defines global rate limiting settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  global: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 1000, // Max requests per window
    redisPrefix: 'rate_limit_global',
  },
  login: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxAttempts: 5, // Max login attempts
    redisPrefix: 'rate_limit_login',
    lockoutDuration: 30 * 60 * 1000, // 30 minutes
  },
  notification: {
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 10, // Max notifications per user
    redisPrefix: 'rate_limit_notification',
  },
  email: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 10, // Max emails per user
    redisPrefix: 'rate_limit_email',
  },
  sms: {
    windowMs: 60 * 60 * 1000, // 1 hour
    maxRequests: 5, // Max SMS per user
    redisPrefix: 'rate_limit_sms',
  },
  mfa: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxAttempts: 5, // Max MFA attempts
    redisPrefix: 'rate_limit_mfa',
    lockoutDuration: 15 * 60 * 1000, // 15 minutes
  },
};
 
