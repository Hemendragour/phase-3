 
/**
 * sms.config.js
 * Professional-level SMS configuration for auth-service-phase3-kafka
 * Configures SMS provider settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  provider: process.env.SMS_PROVIDER || 'twilio',
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    phoneNumber: process.env.TWILIO_PHONE_NUMBER,
  },
  rateLimit: {
    maxSMS: 5,
    windowMs: 60 * 60 * 1000, // 1 hour
    redisPrefix: 'rate_limit_sms',
  },
};
 
