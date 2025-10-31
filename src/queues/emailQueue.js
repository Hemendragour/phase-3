
/**
 * emailQueue.js
 * Professional-level legacy email queue for auth-service-phase3-kafka
 * Manages email jobs using Bull with Redis
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import Queue from 'bull';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// const emailQueue = new Queue('email-queue', {
//   redis: process.env.REDIS_NODES ? JSON.parse(process.env.REDIS_NODES) : { host: 'redis', port: 7001, password: process.env.REDIS_PASSWORD },
//   settings: {
//     maxStalledCount: 3,
//     lockDuration: 30000,
//     stalledInterval: 30000,
//   },
// });

// /**
//  * Adds an email job to the queue
//  * @param {Object} jobData - { userId, template, data }
//  * @param {Object} options - Job options
//  */
// async function addEmailJob(jobData, options = {}) {
//   try {
//     const job = await emailQueue.add(jobData, {
//       attempts: 3,
//       backoff: { type: 'exponential', delay: 1000 },
//       removeOnComplete: true,
//       removeOnFail: false,
//       ...options,
//     });
//     LoggerUtil.info('Email job added to queue', { jobId: job.id, userId: jobData.userId });

//     // Log queue addition audit event
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: jobData.userId || null,
//       action: 'EMAIL_JOB_QUEUED',
//       ipAddress: 'system',
//       status: 'SUCCESS',
//       severity: 'LOW',
//       timestamp: new Date().toISOString(),
//       metadata: { jobId: job.id, template: jobData.template },
//     });

//     return job;
//   } catch (error) {
//     LoggerUtil.error('Failed to add email job to queue', { error: error.message, userId: jobData.userId });
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: jobData.userId || null,
//       action: 'EMAIL_JOB_QUEUE_FAILED',
//       ipAddress: 'system',
//       status: 'ERROR',
//       severity: 'HIGH',
//       timestamp: new Date().toISOString(),
//       metadata: { error: error.message },
//     });
//     throw error;
//   } finally {
//     await AuditProducer.disconnect().catch((err) =>
//       LoggerUtil.error('Producer disconnect failed', { error: err.message })
//     );
//   }
// }

// /**
//  * Initializes email queue event listeners
//  */
// function initializeEmailQueue() {
//   emailQueue.on('error', (error) => {
//     LoggerUtil.error('Email queue error', { error: error.message });
//   });

//   emailQueue.on('stalled', async (job) => {
//     LoggerUtil.warn('Email job stalled', { jobId: job.id });
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: job.data.userId || null,
//       action: 'EMAIL_JOB_STALLED',
//       ipAddress: 'system',
//       status: 'WARNING',
//       severity: 'MEDIUM',
//       timestamp: new Date().toISOString(),
//       metadata: { jobId: job.id },
//     });
//     await AuditProducer.disconnect().catch((err) =>
//       LoggerUtil.error('Producer disconnect failed', { error: err.message })
//     );
//   });

//   LoggerUtil.info('Email queue initialized');
// }

// export default { emailQueue, addEmailJob, initializeEmailQueue };



// import Bull from 'bull';
// import { redis } from '../database/redis.js';
// import EmailService from '../services/email.service.js';
// import LoggerUtil from '../utils/logger.util.js';

// const logger = LoggerUtil;

// Email queue for handling email tasks
// const emailQueue = new Bull('email-queue', {
//   redis: {
//     host: process.env.REDIS_HOST || 'localhost',
//     port: process.env.REDIS_PORT || 7001,
//     password: process.env.REDIS_PASSWORD || undefined,
//   },
//   defaultJobOptions: {
//     removeOnComplete: 100,
//     removeOnFail: 50,
//     attempts: 3,
//     backoff: {
//       type: 'exponential',
//       delay: 2000,
//     },
//   },
// });

// // Process email jobs
// emailQueue.process('send-email', async (job) => {
//   try {
//     logger.info('Processing email job', {
//       jobId: job.id,
//       data: job.data
//     });

//     // FIXED: Add proper JSON validation and error handling
//     let emailData;

//     // Check if job.data is already an object
//     if (typeof job.data === 'object' && job.data !== null) {
//       emailData = job.data;
//     } else if (typeof job.data === 'string') {
//       // Only parse if it's a string
//       try {
//         // Trim whitespace and validate JSON format
//         const trimmedData = job.data.trim();

//         // Check if it looks like valid JSON
//         if (!trimmedData.startsWith('{') && !trimmedData.startsWith('[')) {
//           throw new Error('Data does not appear to be valid JSON');
//         }

//         emailData = JSON.parse(trimmedData);
//       } catch (parseError) {
//         logger.error('JSON parse error in email queue', {
//           error: parseError.message,
//           rawData: job.data,
//           dataType: typeof job.data,
//           dataLength: job.data?.length || 0,
//           firstChars: job.data?.substring(0, 20) || 'N/A'
//         });
//         throw new Error(`Invalid email data format: ${parseError.message}`);
//       }
//     } else {
//       throw new Error(`Unexpected data type: ${typeof job.data}`);
//     }

//     // Validate required email fields
//     if (!emailData.to || !emailData.subject) {
//       throw new Error('Missing required email fields (to, subject)');
//     }

//     // Send email using EmailService
//     const result = await EmailService.sendEmail({
//       to: emailData.to,
//       subject: emailData.subject,
//       html: emailData.html || emailData.body,
//       text: emailData.text,
//       from: emailData.from,
//       attachments: emailData.attachments
//     });

//     logger.info('Email sent successfully', {
//       jobId: job.id,
//       to: emailData.to,
//       subject: emailData.subject,
//       result
//     });

//     return result;

//   } catch (error) {
//     logger.error('Email job failed', {
//       jobId: job.id,
//       error: error.message,
//       stack: error.stack,
//       data: job.data
//     });

//     // Re-throw to trigger Bull's retry mechanism
//     throw error;
//   }
// });

// // Process password reset emails
// emailQueue.process('send-password-reset', async (job) => {
//   try {
//     const { email, resetToken, userName } = job.data;

//     const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

//     await EmailService.sendPasswordResetEmail({
//       to: email,
//       userName,
//       resetUrl
//     });

//     logger.info('Password reset email sent', {
//       jobId: job.id,
//       email
//     });

//   } catch (error) {
//     logger.error('Password reset email failed', {
//       jobId: job.id,
//       error: error.message,
//       data: job.data
//     });
//     throw error;
//   }
// });

// // Process verification emails
// emailQueue.process('send-verification', async (job) => {
//   try {
//     const { email, verificationToken, userName } = job.data;

//     const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;

//     await EmailService.sendVerificationEmail({
//       to: email,
//       userName,
//       verificationUrl
//     });

//     logger.info('Verification email sent', {
//       jobId: job.id,
//       email
//     });

//   } catch (error) {
//     logger.error('Verification email failed', {
//       jobId: job.id,
//       error: error.message,
//       data: job.data
//     });
//     throw error;
//   }
// });

// // Event handlers
// emailQueue.on('completed', (job, result) => {
//   logger.info('Email job completed', {
//     jobId: job.id,
//     type: job.name,
//     result
//   });
// });

// emailQueue.on('failed', (job, error) => {
//   logger.error('Email job failed permanently', {
//     jobId: job.id,
//     type: job.name,
//     error: error.message,
//     attempts: job.attemptsMade,
//     data: job.data
//   });
// });

// emailQueue.on('stalled', (job) => {
//   logger.warn('Email job stalled', {
//     jobId: job.id,
//     type: job.name
//   });
// });

// // Helper methods
// export const addEmailJob = async (type, data, options = {}) => {
//   try {
//     // Ensure data is properly formatted
//     const jobData = typeof data === 'string' ? data : JSON.stringify(data);

//     const job = await emailQueue.add(type, data, {
//       priority: options.priority || 0,
//       delay: options.delay || 0,
//       ...options
//     });

//     logger.info('Email job added to queue', {
//       jobId: job.id,
//       type,
//       data: typeof data === 'object' ? data : 'string_data'
//     });

//     return job;
//   } catch (error) {
//     logger.error('Failed to add email job to queue', {
//       type,
//       error: error.message,
//       data
//     });
//     throw error;
//   }
// };

// // Queue status and health check
// export const getQueueStats = async () => {
//   try {
//     const [waiting, active, completed, failed] = await Promise.all([
//       emailQueue.getWaiting(),
//       emailQueue.getActive(),
//       emailQueue.getCompleted(),
//       emailQueue.getFailed()
//     ]);

//     return {
//       waiting: waiting.length,
//       active: active.length,
//       completed: completed.length,
//       failed: failed.length,
//       total: waiting.length + active.length + completed.length + failed.length
//     };
//   } catch (error) {
//     logger.error('Failed to get queue stats', { error: error.message });
//     return null;
//   }
// };

// // Clean up old jobs
// export const cleanQueue = async () => {
//   try {
//     await emailQueue.clean(24 * 60 * 60 * 1000, 'completed'); // Clean completed jobs older than 24 hours
//     await emailQueue.clean(7 * 24 * 60 * 60 * 1000, 'failed'); // Clean failed jobs older than 7 days
//     logger.info('Email queue cleaned');
//   } catch (error) {
//     logger.error('Failed to clean email queue', { error: error.message });
//   }
// };

// // Graceful shutdown
// export const closeQueue = async () => {
//   try {
//     await emailQueue.close();
//     logger.info('Email queue closed');
//   } catch (error) {
//     logger.error('Error closing email queue', { error: error.message });
//   }
// };

// export default emailQueue;



import Queue from 'bull';
import LoggerUtil from '../utils/logger.util.js';
import EmailService from '../services/email.service.js';

// Create email queue instance
const emailQueue = new Queue('email processing', {
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 7001,
    password: process.env.REDIS_PASSWORD || undefined,
  },
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 2000,
    },
  },
});

class EmailQueue {
  // 🔥 MISSING METHOD - Add this to fix the crash
  static async initializeEmailQueue() {
    try {
      LoggerUtil.info('Initializing email queue...');

      // Setup all the processors and event handlers
      await this.setupProcessors();
      await this.setupEventHandlers();

      LoggerUtil.info('Email queue initialized successfully');
      return emailQueue;
    } catch (error) {
      LoggerUtil.error('Failed to initialize email queue', { error: error.message });
      throw error;
    }
  }

  static async setupProcessors() {
    // Process email jobs
    emailQueue.process('send-email', async (job) => {
      try {
        LoggerUtil.info('Processing email job', {
          jobId: job.id,
          data: job.data
        });

        // FIXED: Add proper JSON validation and error handling
        let emailData;

        // Check if job.data is already an object
        if (typeof job.data === 'object' && job.data !== null) {
          emailData = job.data;
        } else if (typeof job.data === 'string') {
          // Only parse if it's a string
          try {
            // Trim whitespace and validate JSON format
            const trimmedData = job.data.trim();

            // Check if it looks like valid JSON
            if (!trimmedData.startsWith('{') && !trimmedData.startsWith('[')) {
              throw new Error('Data does not appear to be valid JSON');
            }

            emailData = JSON.parse(trimmedData);
          } catch (parseError) {
            LoggerUtil.error('JSON parse error in email queue', {
              error: parseError.message,
              rawData: job.data,
              dataType: typeof job.data,
              dataLength: job.data?.length || 0,
              firstChars: job.data?.substring(0, 20) || 'N/A'
            });
            throw new Error(`Invalid email data format: ${parseError.message}`);
          }
        } else {
          throw new Error(`Unexpected data type: ${typeof job.data}`);
        }

        // Validate required email fields
        if (!emailData.to || !emailData.subject) {
          throw new Error('Missing required email fields (to, subject)');
        }

        // Send email using EmailService
        const result = await EmailService.sendEmail({
          to: emailData.to,
          subject: emailData.subject,
          html: emailData.html || emailData.body,
          text: emailData.text,
          from: emailData.from,
          attachments: emailData.attachments
        });

        LoggerUtil.info('Email sent successfully', {
          jobId: job.id,
          to: emailData.to,
          subject: emailData.subject,
          result
        });

        return result;

      } catch (error) {
        LoggerUtil.error('Email job failed', {
          jobId: job.id,
          error: error.message,
          stack: error.stack,
          data: job.data
        });

        // Re-throw to trigger Bull's retry mechanism
        throw error;
      }
    });

    // Process password reset emails
    emailQueue.process('send-password-reset', async (job) => {
      try {
        const { email, resetToken, userName } = job.data;

        const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;

        await EmailService.sendPasswordResetEmail({
          to: email,
          userName,
          resetUrl
        });

        LoggerUtil.info('Password reset email sent', {
          jobId: job.id,
          email
        });

      } catch (error) {
        LoggerUtil.error('Password reset email failed', {
          jobId: job.id,
          error: error.message,
          data: job.data
        });
        throw error;
      }
    });

    // Process verification emails
    emailQueue.process('send-verification', async (job) => {
      try {
        const { email, verificationToken, userName } = job.data;

        const verificationUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verificationToken}`;

        await EmailService.sendVerificationEmail({
          to: email,
          userName,
          verificationUrl
        });

        LoggerUtil.info('Verification email sent', {
          jobId: job.id,
          email
        });

      } catch (error) {
        LoggerUtil.error('Verification email failed', {
          jobId: job.id,
          error: error.message,
          data: job.data
        });
        throw error;
      }
    });
  }

  static async setupEventHandlers() {
    // Event handlers
    emailQueue.on('completed', (job, result) => {
      LoggerUtil.info('Email job completed', {
        jobId: job.id,
        type: job.name,
        result
      });
    });

    emailQueue.on('failed', (job, error) => {
      LoggerUtil.error('Email job failed permanently', {
        jobId: job.id,
        type: job.name,
        error: error.message,
        attempts: job.attemptsMade,
        data: job.data
      });
    });

    emailQueue.on('stalled', (job) => {
      LoggerUtil.warn('Email job stalled', {
        jobId: job.id,
        type: job.name
      });
    });
  }

  // Get the queue instance
  static getQueue() {
    return emailQueue;
  }
}

// Helper methods
export const addEmailJob = async (type, data, options = {}) => {
  try {
    // 🔥 FIXED: Don't stringify data twice
    const job = await emailQueue.add(type, data, {
      priority: options.priority || 0,
      delay: options.delay || 0,
      ...options
    });

    LoggerUtil.info('Email job added to queue', {
      jobId: job.id,
      type,
      data: typeof data === 'object' ? data : 'string_data'
    });

    return job;
  } catch (error) {
    LoggerUtil.error('Failed to add email job to queue', {
      type,
      error: error.message,
      data
    });
    throw error;
  }
};

// Queue status and health check
export const getQueueStats = async () => {
  try {
    const [waiting, active, completed, failed] = await Promise.all([
      emailQueue.getWaiting(),
      emailQueue.getActive(),
      emailQueue.getCompleted(),
      emailQueue.getFailed()
    ]);

    return {
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      total: waiting.length + active.length + completed.length + failed.length
    };
  } catch (error) {
    LoggerUtil.error('Failed to get queue stats', { error: error.message });
    return null;
  }
};

// Clean up old jobs
export const cleanQueue = async () => {
  try {
    await emailQueue.clean(24 * 60 * 60 * 1000, 'completed'); // Clean completed jobs older than 24 hours
    await emailQueue.clean(7 * 24 * 60 * 60 * 1000, 'failed'); // Clean failed jobs older than 7 days
    LoggerUtil.info('Email queue cleaned');
  } catch (error) {
    LoggerUtil.error('Failed to clean email queue', { error: error.message });
  }
};

// Graceful shutdown
export const closeQueue = async () => {
  try {
    await emailQueue.close();
    LoggerUtil.info('Email queue closed');
  } catch (error) {
    LoggerUtil.error('Error closing email queue', { error: error.message });
  }
};

export default EmailQueue;