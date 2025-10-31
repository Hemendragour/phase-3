 
/**
 * email.config.js
 * Professional-level email configuration for auth-service-phase3-kafka
 * Configures email provider settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  provider: process.env.EMAIL_PROVIDER || 'aws-ses',
  aws: {
    accessKeyId: process.env.AWS_SES_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SES_SECRET_ACCESS_KEY,
    region: process.env.AWS_SES_REGION || 'us-east-1',
  },
  sender: {
    name: process.env.EMAIL_SENDER_NAME || 'xAI Auth Service',
    address: process.env.EMAIL_SENDER_ADDRESS || 'no-reply@xai.auth',
  },
  templates: {
    welcome: 'welcome-email',
    mfa: 'mfa-email',
    passwordReset: 'password-reset-email',
    notification: 'notification-email',
  },
  rateLimit: {
    maxEmails: 10,
    windowMs: 60 * 60 * 1000, // 1 hour
    redisPrefix: 'rate_limit_email',
  },
};
 
