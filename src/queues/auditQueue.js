 
/**
 * auditQueue.js
 * Professional-level legacy audit queue for auth-service-phase3-kafka
 * Manages audit jobs using Bull with Redis
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import Queue from 'bull';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const auditQueue = new Queue('audit-queue', {
  redis: {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: parseInt(process.env.REDIS_PORT) || 7001,
    password: process.env.REDIS_PASSWORD
  },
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

class AuditQueue {
  /**
   * 🔥 MISSING METHOD - This is what your queueManager needs!
   */
  static async initializeAuditQueue() {
    try {
      LoggerUtil.info('Initializing audit queue...');
      
      // Setup processors and event handlers
      await this.setupProcessors();
      await this.setupEventHandlers();
      
      LoggerUtil.info('Audit queue initialized successfully');
      return auditQueue;
    } catch (error) {
      LoggerUtil.error('Failed to initialize audit queue', { error: error.message });
      throw error;
    }
  }

  /**
   * Setup audit processors
   */
  static async setupProcessors() {
    // Process audit events
    auditQueue.process('audit-event', async (job) => {
      try {
        LoggerUtil.info('Processing audit job', {
          jobId: job.id,
          eventId: job.data.eventId,
          action: job.data.action
        });

        // Validate required fields
        if (!job.data.eventId || !job.data.action) {
          throw new Error('Missing required audit fields (eventId, action)');
        }

        // Send audit event to Kafka
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent(job.data);

        LoggerUtil.info('Audit event processed successfully', {
          jobId: job.id,
          eventId: job.data.eventId,
          action: job.data.action
        });

        return { success: true, eventId: job.data.eventId };

      } catch (error) {
        LoggerUtil.error('Audit job processing failed', {
          jobId: job.id,
          error: error.message,
          stack: error.stack,
          eventData: job.data
        });

        // Re-throw to trigger Bull's retry mechanism
        throw error;
      } finally {
        try {
          await AuditProducer.disconnect();
        } catch (err) {
          LoggerUtil.error('Producer disconnect failed', { error: err.message });
        }
      }
    });
  }

  /**
   * Setup event handlers
   */
  static async setupEventHandlers() {
    auditQueue.on('error', (error) => {
      LoggerUtil.error('Audit queue error', { error: error.message });
    });

    auditQueue.on('completed', (job, result) => {
      LoggerUtil.info('Audit job completed', {
        jobId: job.id,
        eventId: job.data.eventId,
        action: job.data.action,
        result
      });
    });

    auditQueue.on('failed', (job, error) => {
      LoggerUtil.error('Audit job failed permanently', {
        jobId: job.id,
        eventId: job.data.eventId,
        action: job.data.action,
        error: error.message,
        attempts: job.attemptsMade
      });
    });

    auditQueue.on('stalled', (job) => {
      LoggerUtil.warn('Audit job stalled', { 
        jobId: job.id,
        eventId: job.data.eventId,
        action: job.data.action
      });
    });

    auditQueue.on('active', (job) => {
      LoggerUtil.debug('Audit job started', {
        jobId: job.id,
        eventId: job.data.eventId,
        action: job.data.action
      });
    });
  }

  /**
   * Get the queue instance
   */
  static getQueue() {
    return auditQueue;
  }
}

/**
 * 🔥 OPTIMIZED: Adds an audit job to the queue
 * @param {Object} auditEvent - Audit event data
 * @param {Object} options - Job options
 */
async function addAuditJob(auditEvent, options = {}) {
  try {
    // Validate required fields
    if (!auditEvent.eventId || !auditEvent.action) {
      throw new Error('Missing required audit fields: eventId and action are required');
    }

    const job = await auditQueue.add('audit-event', auditEvent, {
      priority: options.priority || 0,
      delay: options.delay || 0,
      ...options,
    });

    LoggerUtil.info('Audit job added to queue', { 
      jobId: job.id, 
      eventId: auditEvent.eventId,
      action: auditEvent.action
    });

    // 🔥 OPTIMIZED: Don't create recursive audit events for audit operations
    // This prevents infinite loops in audit logging
    if (auditEvent.action !== 'AUDIT_JOB_QUEUED' && auditEvent.action !== 'AUDIT_JOB_QUEUE_FAILED') {
      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: auditEvent.userId || null,
          action: 'AUDIT_JOB_QUEUED',
          ipAddress: 'system',
          status: 'SUCCESS',
          severity: 'LOW',
          timestamp: new Date().toISOString(),
          metadata: { jobId: job.id, eventId: auditEvent.eventId, originalAction: auditEvent.action },
        });
      } catch (auditError) {
        LoggerUtil.warn('Failed to log audit job queued event', { error: auditError.message });
      } finally {
        try {
          await AuditProducer.disconnect();
        } catch (err) {
          LoggerUtil.error('Producer disconnect failed', { error: err.message });
        }
      }
    }

    return job;
  } catch (error) {
    LoggerUtil.error('Failed to add audit job to queue', { 
      error: error.message, 
      eventId: auditEvent.eventId,
      action: auditEvent.action
    });

    // Log failure (but avoid recursion)
    if (auditEvent.action !== 'AUDIT_JOB_QUEUE_FAILED') {
      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: auditEvent.userId || null,
          action: 'AUDIT_JOB_QUEUE_FAILED',
          ipAddress: 'system',
          status: 'ERROR',
          severity: 'HIGH',
          timestamp: new Date().toISOString(),
          metadata: { error: error.message, originalAction: auditEvent.action },
        });
      } catch (auditError) {
        LoggerUtil.error('Failed to log audit job queue failure', { error: auditError.message });
      } finally {
        try {
          await AuditProducer.disconnect();
        } catch (err) {
          LoggerUtil.error('Producer disconnect failed', { error: err.message });
        }
      }
    }

    throw error;
  }
}

/**
 * 🔥 LEGACY SUPPORT: Keep your original function for backward compatibility
 */
function initializeAuditQueue() {
  LoggerUtil.warn('Using deprecated initializeAuditQueue function. Use AuditQueue.initializeAuditQueue() instead.');
  return AuditQueue.initializeAuditQueue();
}

/**
 * Get queue statistics
 */
async function getQueueStats() {
  try {
    const [waiting, active, completed, failed] = await Promise.all([
      auditQueue.getWaiting(),
      auditQueue.getActive(),
      auditQueue.getCompleted(),
      auditQueue.getFailed()
    ]);

    return {
      waiting: waiting.length,
      active: active.length,
      completed: completed.length,
      failed: failed.length,
      total: waiting.length + active.length + completed.length + failed.length
    };
  } catch (error) {
    LoggerUtil.error('Failed to get audit queue stats', { error: error.message });
    return null;
  }
}

/**
 * Clean up old jobs
 */
async function cleanQueue() {
  try {
    await auditQueue.clean(24 * 60 * 60 * 1000, 'completed'); // Clean completed jobs older than 24 hours
    await auditQueue.clean(7 * 24 * 60 * 60 * 1000, 'failed'); // Clean failed jobs older than 7 days
    LoggerUtil.info('Audit queue cleaned');
  } catch (error) {
    LoggerUtil.error('Failed to clean audit queue', { error: error.message });
  }
}

/**
 * Graceful shutdown
 */
async function closeQueue() {
  try {
    await auditQueue.close();
    LoggerUtil.info('Audit queue closed');
  } catch (error) {
    LoggerUtil.error('Error closing audit queue', { error: error.message });
  }
}

// Export both the class and legacy functions
export default AuditQueue;
export { 
  auditQueue, 
  addAuditJob, 
  initializeAuditQueue, 
  getQueueStats, 
  cleanQueue, 
  closeQueue 
};