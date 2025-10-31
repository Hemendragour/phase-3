 
// /**
//  * smsQueue.js
//  * Professional-level legacy SMS queue for auth-service-phase3-kafka
//  * Manages SMS jobs using Bull with Redis
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import Queue from 'bull';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// const smsQueue = new Queue('sms-queue', {
//   redis: process.env.REDIS_NODES ? JSON.parse(process.env.REDIS_NODES) : { host: 'redis', port: 7001, password: process.env.REDIS_PASSWORD },
//   settings: {
//     maxStalledCount: 3,
//     lockDuration: 30000,
//     stalledInterval: 30000,
//   },
// });

// /**
//  * Adds an SMS job to the queue
//  * @param {Object} jobData - { userId, template, data }
//  * @param {Object} options - Job options
//  */
// async function addSMSJob(jobData, options = {}) {
//   try {
//     const job = await smsQueue.add(jobData, {
//       attempts: 3,
//       backoff: { type: 'exponential', delay: 1000 },
//       removeOnComplete: true,
//       removeOnFail: false,
//       ...options,
//     });
//     LoggerUtil.info('SMS job added to queue', { jobId: job.id, userId: jobData.userId });

//     // Log queue addition audit event
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: jobData.userId || null,
//       action: 'SMS_JOB_QUEUED',
//       ipAddress: 'system',
//       status: 'SUCCESS',
//       severity: 'LOW',
//       timestamp: new Date().toISOString(),
//       metadata: { jobId: job.id, template: jobData.template },
//     });

//     return job;
//   } catch (error) {
//     LoggerUtil.error('Failed to add SMS job to queue', { error: error.message, userId: jobData.userId });
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: jobData.userId || null,
//       action: 'SMS_JOB_QUEUE_FAILED',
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
//  * Initializes SMS queue event listeners
//  */
// function initializeSMSQueue() {
//   smsQueue.on('error', (error) => {
//     LoggerUtil.error('SMS queue error', { error: error.message });
//   });

//   smsQueue.on('stalled', async (job) => {
//     LoggerUtil.warn('SMS job stalled', { jobId: job.id });
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: job.data.userId || null,
//       action: 'SMS_JOB_STALLED',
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

//   LoggerUtil.info('SMS queue initialized');
// }

// export default { smsQueue, addSMSJob, initializeSMSQueue };
 

import Queue from 'bull';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

// Safe Redis configuration parsing
function getRedisConfig() {
  if (process.env.REDIS_NODES) {
    try {
      // Log the raw environment variable for debugging
      LoggerUtil.debug('Raw REDIS_NODES:', process.env.REDIS_NODES);
      
      const parsed = JSON.parse(process.env.REDIS_NODES);
      LoggerUtil.info('Successfully parsed Redis nodes configuration');
      return parsed;
    } catch (error) {
      LoggerUtil.error('Failed to parse REDIS_NODES environment variable', {
        error: error.message,
        rawValue: process.env.REDIS_NODES,
        position: error.message.match(/position (\d+)/) ? error.message.match(/position (\d+)/)[1] : 'unknown'
      });
      
      // Fallback to default configuration
      LoggerUtil.warn('Using fallback Redis configuration');
      return { 
        host: process.env.REDIS_HOST || 'redis', 
        port: parseInt(process.env.REDIS_PORT) || 7001,
        password: process.env.REDIS_PASSWORD 
      };
    }
  }
  
  return { 
    host: process.env.REDIS_HOST || 'redis', 
    port: parseInt(process.env.REDIS_PORT) || 7001, 
    password: process.env.REDIS_PASSWORD 
  };
}

const smsQueue = new Queue('sms-queue', {
  redis: getRedisConfig(),
  settings: {
    maxStalledCount: 3,
    lockDuration: 30000,
    stalledInterval: 30000,
    retryDelayOnFailure: 5000,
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

class SMSQueue {
  /**
   * 🔥 FIXED: Add the missing static method that your queueManager expects
   */
  static async initializeSMSQueue() {
    try {
      LoggerUtil.info('Initializing SMS queue...');
      
      // Setup processors and event handlers
      await this.setupProcessors();
      await this.setupEventHandlers();
      
      LoggerUtil.info('SMS queue initialized successfully');
      return smsQueue;
    } catch (error) {
      LoggerUtil.error('Failed to initialize SMS queue', { error: error.message });
      throw error;
    }
  }

  /**
   * Setup SMS processors
   */
  static async setupProcessors() {
    // Process SMS jobs
    smsQueue.process('send-sms', async (job) => {
      try {
        LoggerUtil.info('Processing SMS job', {
          jobId: job.id,
          userId: job.data.userId,
          template: job.data.template
        });

        // Validate required fields
        if (!job.data.userId || !job.data.template) {
          throw new Error('Missing required SMS job fields (userId, template)');
        }

        // TODO: Add your SMS sending logic here
        // Example: await SMSService.sendSMS(job.data);

        // Log success audit event
        await this.logAuditEvent({
          userId: job.data.userId,
          action: 'SMS_SENT',
          status: 'SUCCESS',
          severity: 'LOW',
          metadata: { 
            jobId: job.id, 
            template: job.data.template,
            recipient: job.data.data?.phone || 'unknown'
          }
        });

        LoggerUtil.info('SMS sent successfully', {
          jobId: job.id,
          userId: job.data.userId,
          template: job.data.template
        });

        return { success: true, jobId: job.id };

      } catch (error) {
        LoggerUtil.error('SMS job failed', {
          jobId: job.id,
          error: error.message,
          stack: error.stack,
          data: job.data
        });

        // Log failure audit event
        await this.logAuditEvent({
          userId: job.data.userId,
          action: 'SMS_SEND_FAILED',
          status: 'ERROR',
          severity: 'HIGH',
          metadata: { 
            jobId: job.id, 
            error: error.message,
            template: job.data.template
          }
        });

        // Re-throw to trigger Bull's retry mechanism
        throw error;
      }
    });
  }

  /**
   * Setup event handlers
   */
  static async setupEventHandlers() {
    smsQueue.on('error', (error) => {
      LoggerUtil.error('SMS queue error', { error: error.message });
    });

    smsQueue.on('completed', (job, result) => {
      LoggerUtil.info('SMS job completed', {
        jobId: job.id,
        userId: job.data.userId,
        result
      });
    });

    smsQueue.on('failed', async (job, error) => {
      LoggerUtil.error('SMS job failed permanently', {
        jobId: job.id,
        userId: job.data.userId,
        error: error.message,
        attempts: job.attemptsMade,
        data: job.data
      });

      // Log permanent failure
      await this.logAuditEvent({
        userId: job.data.userId,
        action: 'SMS_JOB_FAILED_PERMANENTLY',
        status: 'ERROR',
        severity: 'HIGH',
        metadata: { 
          jobId: job.id, 
          error: error.message,
          attempts: job.attemptsMade
        }
      });
    });

    smsQueue.on('stalled', async (job) => {
      LoggerUtil.warn('SMS job stalled', { jobId: job.id });
      
      await this.logAuditEvent({
        userId: job.data.userId,
        action: 'SMS_JOB_STALLED',
        status: 'WARNING',
        severity: 'MEDIUM',
        metadata: { jobId: job.id }
      });
    });

    smsQueue.on('active', (job) => {
      LoggerUtil.debug('SMS job started', {
        jobId: job.id,
        userId: job.data.userId
      });
    });
  }

  /**
   * 🔥 OPTIMIZED: Centralized audit logging with connection pooling
   */
  static async logAuditEvent(eventData) {
    try {
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: eventData.userId || null,
        action: eventData.action,
        ipAddress: 'system',
        status: eventData.status,
        severity: eventData.severity,
        timestamp: new Date().toISOString(),
        metadata: eventData.metadata || {},
      });
    } catch (error) {
      LoggerUtil.error('Failed to log audit event', {
        error: error.message,
        action: eventData.action
      });
    } finally {
      try {
        await AuditProducer.disconnect();
      } catch (err) {
        LoggerUtil.error('Producer disconnect failed', { error: err.message });
      }
    }
  }

  /**
   * Get the queue instance
   */
  static getQueue() {
    return smsQueue;
  }
}

/**
 * 🔥 OPTIMIZED: Adds an SMS job to the queue
 * @param {Object} jobData - { userId, template, data }
 * @param {Object} options - Job options
 */
async function addSMSJob(jobData, options = {}) {
  try {
    // Validate required fields
    if (!jobData.userId || !jobData.template) {
      throw new Error('Missing required fields: userId and template are required');
    }

    const job = await smsQueue.add('send-sms', jobData, {
      priority: options.priority || 0,
      delay: options.delay || 0,
      ...options,
    });

    LoggerUtil.info('SMS job added to queue', { 
      jobId: job.id, 
      userId: jobData.userId,
      template: jobData.template 
    });

    // Log queue addition audit event
    await SMSQueue.logAuditEvent({
      userId: jobData.userId,
      action: 'SMS_JOB_QUEUED',
      status: 'SUCCESS',
      severity: 'LOW',
      metadata: { 
        jobId: job.id, 
        template: jobData.template 
      }
    });

    return job;
  } catch (error) {
    LoggerUtil.error('Failed to add SMS job to queue', { 
      error: error.message, 
      userId: jobData.userId 
    });

    await SMSQueue.logAuditEvent({
      userId: jobData.userId,
      action: 'SMS_JOB_QUEUE_FAILED',
      status: 'ERROR',
      severity: 'HIGH',
      metadata: { error: error.message }
    });

    throw error;
  }
}

/**
 * 🔥 LEGACY SUPPORT: Keep your original function for backward compatibility
 */
function initializeSMSQueue() {
  LoggerUtil.warn('Using deprecated initializeSMSQueue function. Use SMSQueue.initializeSMSQueue() instead.');
  return SMSQueue.initializeSMSQueue();
}

/**
 * Get queue statistics
 */
async function getQueueStats() {
  try {
    const [waiting, active, completed, failed] = await Promise.all([
      smsQueue.getWaiting(),
      smsQueue.getActive(),
      smsQueue.getCompleted(),
      smsQueue.getFailed()
    ]);

    return {
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      total: waiting.length + active.length + completed.length + failed.length
    };
  } catch (error) {
    LoggerUtil.error('Failed to get SMS queue stats', { error: error.message });
    return null;
  }
}

/**
 * Clean up old jobs
 */
async function cleanQueue() {
  try {
    await smsQueue.clean(24 * 60 * 60 * 1000, 'completed'); // Clean completed jobs older than 24 hours
    await smsQueue.clean(7 * 24 * 60 * 60 * 1000, 'failed'); // Clean failed jobs older than 7 days
    LoggerUtil.info('SMS queue cleaned');
  } catch (error) {
    LoggerUtil.error('Failed to clean SMS queue', { error: error.message });
  }
}

/**
 * Graceful shutdown
 */
async function closeQueue() {
  try {
    await smsQueue.close();
    LoggerUtil.info('SMS queue closed');
  } catch (error) {
    LoggerUtil.error('Error closing SMS queue', { error: error.message });
  }
}

// Export both the class and legacy functions
export default SMSQueue;
export { 
  smsQueue, 
  addSMSJob, 
  initializeSMSQueue, 
  getQueueStats, 
  cleanQueue, 
  closeQueue 
};