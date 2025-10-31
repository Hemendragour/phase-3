
/**
 * notification.config.js
 * Professional-level push notification configuration for auth-service-phase3-kafka
 * Configures Firebase Cloud Messaging settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// export default {
//   firebaseCredentials: {
//     projectId: process.env.FIREBASE_PROJECT_ID,
//     privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
//     clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
//   },
//   defaultIcon: process.env.NOTIFICATION_DEFAULT_ICON || '/icon-192x192.png',
//   defaultBadge: process.env.NOTIFICATION_DEFAULT_BADGE || '/badge-72x72.png',
//   maxRetries: 3,
//   retryDelay: 1000, // ms
//   rateLimit: {
//     maxNotifications: 10,
//     windowMs: 60 * 1000, // 1 minute
//     redisPrefix: 'rate_limit_notification',
//   },
//   ttl: {
//     default: 86400, // 24 hours
//     urgent: 3600, // 1 hour
//   },
// }
//
//
// // src/config/notifications/notification.config.js
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const notificationConfig = {
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
    // Handle private key with proper error handling
    privateKey: process.env.FIREBASE_PRIVATE_KEY 
      ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') 
      : '',
    databaseURL: process.env.FIREBASE_DATABASE_URL || '',
  },
  
  email: {
    smtp: {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
      },
    },
    from: {
      name: process.env.EMAIL_FROM_NAME || 'Auth Service',
      address: process.env.EMAIL_FROM_ADDRESS || 'noreply@authservice.com',
    },
    templates: {
      passwordReset: {
        subject: 'Password Reset Request',
        templateId: 'password-reset',
      },
      emailVerification: {
        subject: 'Verify Your Email',
        templateId: 'email-verification',
      },
      accountLocked: {
        subject: 'Account Security Alert',
        templateId: 'account-locked',
      },
      twoFactorCode: {
        subject: 'Your Two-Factor Authentication Code',
        templateId: '2fa-code',
      },
    },
  },
  
  sms: {
    twilio: {
      accountSid: process.env.TWILIO_ACCOUNT_SID || '',
      authToken: process.env.TWILIO_AUTH_TOKEN || '',
      fromNumber: process.env.TWILIO_PHONE_NUMBER || '',
    },
  },
  
  push: {
    vapid: {
      publicKey: process.env.VAPID_PUBLIC_KEY || '',
      privateKey: process.env.VAPID_PRIVATE_KEY || '',
      subject: process.env.VAPID_SUBJECT || 'mailto:admin@authservice.com',
    },
  },
  
  // Notification preferences
  preferences: {
    maxRetries: parseInt(process.env.NOTIFICATION_MAX_RETRIES || '3'),
    retryDelay: parseInt(process.env.NOTIFICATION_RETRY_DELAY || '5000'), // 5 seconds
    timeout: parseInt(process.env.NOTIFICATION_TIMEOUT || '30000'), // 30 seconds
    batchSize: parseInt(process.env.NOTIFICATION_BATCH_SIZE || '100'),
  },
  
  // Rate limiting
  rateLimit: {
    email: {
      perMinute: parseInt(process.env.EMAIL_RATE_LIMIT_PER_MINUTE || '10'),
      perHour: parseInt(process.env.EMAIL_RATE_LIMIT_PER_HOUR || '100'),
    },
    sms: {
      perMinute: parseInt(process.env.SMS_RATE_LIMIT_PER_MINUTE || '5'),
      perHour: parseInt(process.env.SMS_RATE_LIMIT_PER_HOUR || '50'),
    },
    push: {
      perMinute: parseInt(process.env.PUSH_RATE_LIMIT_PER_MINUTE || '20'),
      perHour: parseInt(process.env.PUSH_RATE_LIMIT_PER_HOUR || '200'),
    },
  },
};

// Validate required Firebase configuration
const validateFirebaseConfig = () => {
  const { projectId, clientEmail, privateKey } = notificationConfig.firebase;
  
  if (!projectId || !clientEmail || !privateKey) {
    console.warn(
      'Firebase configuration is incomplete. Push notifications will be disabled.',
      {
        hasProjectId: !!projectId,
        hasClientEmail: !!clientEmail,
        hasPrivateKey: !!privateKey,
      }
    );
    return false;
  }
  
  return true;
};

// Validate required email configuration
const validateEmailConfig = () => {
  const { host, auth } = notificationConfig.email.smtp;
  
  if (!host || !auth.user || !auth.pass) {
    console.warn(
      'Email configuration is incomplete. Email notifications will be disabled.',
      {
        hasHost: !!host,
        hasUser: !!auth.user,
        hasPass: !!auth.pass,
      }
    );
    return false;
  }
  
  return true;
};

// Validate required SMS configuration
const validateSmsConfig = () => {
  const { accountSid, authToken, fromNumber } = notificationConfig.sms.twilio;
  
  if (!accountSid || !authToken || !fromNumber) {
    console.warn(
      'Twilio configuration is incomplete. SMS notifications will be disabled.',
      {
        hasAccountSid: !!accountSid,
        hasAuthToken: !!authToken,
        hasFromNumber: !!fromNumber,
      }
    );
    return false;
  }
  
  return true;
};

// Add validation results to config
notificationConfig.enabled = {
  firebase: validateFirebaseConfig(),
  email: validateEmailConfig(),
  sms: validateSmsConfig(),
  push: !!notificationConfig.push.vapid.publicKey && !!notificationConfig.push.vapid.privateKey,
};

export default notificationConfig;;
