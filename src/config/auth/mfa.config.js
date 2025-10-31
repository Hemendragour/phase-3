 
/**
 * mfa.config.js
 * Professional-level MFA configuration for auth-service-phase3-kafka
 * Configures TOTP, SMS, and email MFA settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  totp: {
    issuer: 'xAI Auth Service',
    window: 1, // Allow 1 time step (30s) before/after
    digits: 6,
    period: 30, // Seconds
  },
  sms: {
    enabled: process.env.MFA_SMS_ENABLED === 'true',
    provider: process.env.MFA_SMS_PROVIDER || 'twilio',
    maxAttempts: 3,
    retryDelay: 60 * 1000, // 1 minute
  },
  email: {
    enabled: process.env.MFA_EMAIL_ENABLED === 'true',
    template: 'mfa-email',
    expiry: 5 * 60 * 1000, // 5 minutes
  },
  rateLimit: {
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  },
};
 
