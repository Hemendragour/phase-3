
// /**
//  * email.service.js
//  * Professional-level email notification service for auth-service-phase3-kafka
//  * Sends transactional emails (e.g., verification, password reset)
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import AWS from 'aws-sdk';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { AuditLog } from '../models/index.js';
// import emailConfig from '../config/notifications/email.config.js';

// // Initialize AWS SES
// AWS.config.update({
//   accessKeyId: emailConfig.awsAccessKey,
//   secretAccessKey: emailConfig.awsSecretKey,
//   region: emailConfig.awsRegion,
// });
// const ses = new AWS.SES({ apiVersion: '2010-12-01' });

// // Redis client
// const redisClient = new Redis(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     maxRetriesPerRequest: 10,
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
//       if (times > 10) {
//         logger.error('Redis retry time exhausted');
//         return null;
//       }
//       return delay;
//     },
//   },
// });

// class EmailService {
//   // Send email
//   static async sendEmail(to, subject, template, data, userId, ipAddress) {
//     try {
//       // Rate limit email sending (10/hour per user)
//       const rateLimitKey = `email_rate:${userId}`;
//       const emailCount = await redisClient.incr(rateLimitKey);
//       if (emailCount === 1) await redisClient.expire(rateLimitKey, 3600);
//       if (emailCount > 10) throw new Error('Email rate limit exceeded');

//       // Render template
//       let htmlBody;
//       switch (template) {
//         case 'verification':
//           htmlBody = this.renderVerificationTemplate(data);
//           break;
//         case 'password_reset':
//           htmlBody = this.renderPasswordResetTemplate(data);
//           break;
//         case 'mfa_code':
//           htmlBody = this.renderMFACodeTemplate(data);
//           break;
//         default:
//           throw new Error('Invalid email template');
//       }

//       const params = {
//         Source: emailConfig.sender,
//         Destination: { ToAddresses: [to] },
//         Message: {
//           Subject: { Data: subject },
//           Body: { Html: { Data: htmlBody } },
//         },
//       };

//       await ses.sendEmail(params).promise();

//       await AuditLog.logAction({
//         userId,
//         action: 'EMAIL_SENT',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { template, to },
//       });

//       userEmitter.emit('email:sent', {
//         userId,
//         template,
//         to,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Email sending failed', { error: error.message, userId, to });
//       throw error;
//     }
//   }

//   // Render verification email template
//   static renderVerificationTemplate({ verificationUrl }) {
//     return `
//       <html>
//         <body>
//           <h2>Verify Your Account</h2>
//           <p>Please click the link below to verify your email address:</p>
//           <a href="${verificationUrl}">Verify Email</a>
//           <p>This link expires in 24 hours.</p>
//         </body>
//       </html>
//     `;
//   }

//   // Render password reset email template
//   static renderPasswordResetTemplate({ resetUrl }) {
//     return `
//       <html>
//         <body>
//           <h2>Reset Your Password</h2>
//           <p>Click the link below to reset your password:</p>
//           <a href="${resetUrl}">Reset Password</a>
//           <p>This link expires in 1 hour.</p>
//         </body>
//       </html>
//     `;
//   }

//   // Render MFA code email template
//   static renderMFACodeTemplate({ code }) {
//     return `
//       <html>
//         <body>
//           <h2>Your MFA Code</h2>
//           <p>Your one-time code is: <strong>${code}</strong></p>
//           <p>This code expires in 10 minutes.</p>
//         </body>
//       </html>
//     `;
//   }
// }

// export default EmailService;




/**
 * email.service.js
 * Professional-level email notification service for auth-service-phase3-kafka
 * Sends transactional emails (e.g., verification, password reset)
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import AWS from 'aws-sdk';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { AuditLog } from '../models/index.js';
import emailConfig from '../config/notifications/email.config.js';

// Initialize AWS SES
AWS.config.update({
  accessKeyId: emailConfig.awsAccessKey,
  secretAccessKey: emailConfig.awsSecretKey,
  region: emailConfig.awsRegion,
});
const ses = new AWS.SES({ apiVersion: '2010-12-01' });

class EmailService {
  // Send email
  static async sendEmail(to, subject, template, data, userId, ipAddress) {
    try {
      // ❌ Redis-based rate limiting removed

      // Render email HTML
      let htmlBody;
      switch (template) {
        case 'verification':
          htmlBody = this.renderVerificationTemplate(data);
          break;
        case 'password_reset':
          htmlBody = this.renderPasswordResetTemplate(data);
          break;
        case 'mfa_code':
          htmlBody = this.renderMFACodeTemplate(data);
          break;
        default:
          throw new Error('Invalid email template');
      }

      const params = {
        Source: emailConfig.sender,
        Destination: { ToAddresses: [to] },
        Message: {
          Subject: { Data: subject },
          Body: { Html: { Data: htmlBody } },
        },
      };

      await ses.sendEmail(params).promise();

      await AuditLog.logAction({
        userId,
        action: 'EMAIL_SENT',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { template, to },
      });

      userEmitter.emit('email:sent', {
        userId,
        template,
        to,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Email sending failed', { error: error.message, userId, to });
      throw error;
    }
  }

  // Verification email template
  static renderVerificationTemplate({ verificationUrl }) {
    return `
      <html>
        <body>
          <h2>Verify Your Account</h2>
          <p>Please click the link below to verify your email address:</p>
          <a href="${verificationUrl}">Verify Email</a>
          <p>This link expires in 24 hours.</p>
        </body>
      </html>
    `;
  }

  // Password reset template
  static renderPasswordResetTemplate({ resetUrl }) {
    return `
      <html>
        <body>
          <h2>Reset Your Password</h2>
          <p>Click the link below to reset your password:</p>
          <a href="${resetUrl}">Reset Password</a>
          <p>This link expires in 1 hour.</p>
        </body>
      </html>
    `;
  }

  // MFA code template
  static renderMFACodeTemplate({ code }) {
    return `
      <html>
        <body>
          <h2>Your MFA Code</h2>
          <p>Your one-time code is: <strong>${code}</strong></p>
          <p>This code expires in 10 minutes.</p>
        </body>
      </html>
    `;
  }
}

export default EmailService;
