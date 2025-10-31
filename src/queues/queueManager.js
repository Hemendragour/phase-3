/**
 * queueManager.js
 * Professional-level legacy queue manager for auth-service-phase3-kafka
 * Manages initialization and lifecycle of Bull queues
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import EmailQueue from './emailQueue.js';
// import SMSQueue from './smsQueue.js';
// import AuditQueue from './auditQueue.js';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// class QueueManager {
//   /**
//    * Initializes all queues
//    */
//   static async initializeQueues() {
//     try {
//       // Initialize queues with await for proper error handling
//       await EmailQueue.initializeEmailQueue();
//       await SMSQueue.initializeSMSQueue();
//       await AuditQueue.initializeAuditQueue();
      
//       LoggerUtil.info('All legacy queues initialized successfully');

//       // Log queue manager initialization audit event
//       try {
//         await AuditProducer.connect();
//         await AuditProducer.sendAuditEvent({
//           eventId: uuidv4(),
//           userId: null,
//           action: 'QUEUE_MANAGER_INITIALIZED',
//           ipAddress: 'system',
//           status: 'SUCCESS',
//           severity: 'LOW',
//           timestamp: new Date().toISOString(),
//           metadata: { queues: ['email', 'sms', 'audit'] },
//         });
//       } catch (auditError) {
//         LoggerUtil.warn('Failed to send queue initialization audit event', { 
//           error: auditError.message 
//         });
//         // Don't throw here, just log the warning
//       }
      
//     } catch (error) {
//       LoggerUtil.error('Queue manager initialization failed', { error: error.message });
      
//       // Try to send audit event for failure
//       try {
//         await AuditProducer.connect();
//         await AuditProducer.sendAuditEvent({
//           eventId: uuidv4(),
//           userId: null,
//           action: 'QUEUE_MANAGER_INIT_FAILED',
//           ipAddress: 'system',
//           status: 'ERROR',
//           severity: 'HIGH',
//           timestamp: new Date().toISOString(),
//           metadata: { error: error.message },
//         });
//       } catch (auditError) {
//         LoggerUtil.error('Failed to send queue initialization failure audit event', { 
//           error: auditError.message 
//         });
//       }
      
//       throw error;
//     } finally {
//       // Safely disconnect audit producer
//       try {
//         await AuditProducer.disconnect();
//       } catch (disconnectError) {
//         LoggerUtil.error('Producer disconnect failed', { 
//           error: disconnectError.message 
//         });
//       }
//     }
//   }

//   /**
//    * Closes all queues
//    */
//   static async closeQueues() {
//     try {
//       const closePromises = [];
      
//       // Only close queues that exist and have close methods
//       if (EmailQueue.emailQueue && typeof EmailQueue.emailQueue.close === 'function') {
//         closePromises.push(EmailQueue.emailQueue.close());
//       }
      
//       if (SMSQueue.smsQueue && typeof SMSQueue.smsQueue.close === 'function') {
//         closePromises.push(SMSQueue.smsQueue.close());
//       }
      
//       if (AuditQueue.auditQueue && typeof AuditQueue.auditQueue.close === 'function') {
//         closePromises.push(AuditQueue.auditQueue.close());
//       }
      
//       await Promise.allSettled(closePromises);
//       LoggerUtil.info('All legacy queues closed successfully');
      
//     } catch (error) {
//       LoggerUtil.error('Queue manager closure failed', { error: error.message });
//       throw error;
//     }
//   }

//   /**
//    * Gets queue instance by name
//    * @param {string} queueName - Name of the queue
//    * @returns {Object|null} Queue instance or null if not found
//    */
//   static getQueue(queueName) {
//     try {
//       const queues = {
//         email: EmailQueue.emailQueue,
//         sms: SMSQueue.smsQueue,
//         audit: AuditQueue.auditQueue,
//       };
      
//       const queue = queues[queueName] || null;
      
//       if (!queue) {
//         LoggerUtil.warn(`Queue '${queueName}' not found or not initialized`);
//       }
      
//       return queue;
//     } catch (error) {
//       LoggerUtil.error(`Error getting queue '${queueName}'`, { error: error.message });
//       return null;
//     }
//   }

//   /**
//    * Health check for all queues
//    * @returns {Object} Health status of all queues
//    */
//   static async getQueueHealth() {
//     const health = {
//       email: false,
//       sms: false,
//       audit: false,
//       timestamp: new Date().toISOString()
//     };

//     try {
//       // Check email queue health
//       if (EmailQueue.emailQueue) {
//         health.email = await EmailQueue.emailQueue.isReady();
//       }
//     } catch (error) {
//       LoggerUtil.warn('Email queue health check failed', { error: error.message });
//     }

//     try {
//       // Check SMS queue health
//       if (SMSQueue.smsQueue) {
//         health.sms = await SMSQueue.smsQueue.isReady();
//       }
//     } catch (error) {
//       LoggerUtil.warn('SMS queue health check failed', { error: error.message });
//     }

//     try {
//       // Check audit queue health
//       if (AuditQueue.auditQueue) {
//         health.audit = await AuditQueue.auditQueue.isReady();
//       }
//     } catch (error) {
//       LoggerUtil.warn('Audit queue health check failed', { error: error.message });
//     }

//     return health;
//   }

//   /**
//    * Graceful shutdown of all queues
//    */
//   static async gracefulShutdown() {
//     LoggerUtil.info('Starting graceful shutdown of queue manager...');
    
//     try {
//       // First, stop accepting new jobs
//       const queues = [
//         EmailQueue.emailQueue,
//         SMSQueue.smsQueue,
//         AuditQueue.auditQueue
//       ].filter(queue => queue); // Filter out null/undefined queues

//       // Pause all queues
//       await Promise.allSettled(
//         queues.map(queue => {
//           if (typeof queue.pause === 'function') {
//             return queue.pause();
//           }
//           return Promise.resolve();
//         })
//       );

//       // Wait for active jobs to complete (with timeout)
//       const timeout = 30000; // 30 seconds
//       const waitPromises = queues.map(queue => {
//         if (typeof queue.whenCurrentJobsFinished === 'function') {
//           return Promise.race([
//             queue.whenCurrentJobsFinished(),
//             new Promise(resolve => setTimeout(resolve, timeout))
//           ]);
//         }
//         return Promise.resolve();
//       });

//       await Promise.allSettled(waitPromises);

//       // Finally close all queues
//       await this.closeQueues();
      
//       LoggerUtil.info('Queue manager graceful shutdown completed');
      
//     } catch (error) {
//       LoggerUtil.error('Error during graceful shutdown', { error: error.message });
//       throw error;
//     }
//   }
// }

// export default QueueManager;



import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

// In-memory queues using Map
const queues = {
  email: new Map(),
  sms: new Map(),
  audit: new Map(),
};

class QueueManager {
  static async initializeQueues() {
    try {
      LoggerUtil.info('Initializing email queue (in-memory)...');
      queues.email.clear();
      LoggerUtil.info('Email queue initialized successfully');

      LoggerUtil.info('Initializing SMS queue (in-memory)...');
      queues.sms.clear();
      LoggerUtil.info('SMS queue initialized successfully');

      LoggerUtil.info('Initializing audit queue (in-memory)...');
      queues.audit.clear();
      LoggerUtil.info('Audit queue initialized successfully');

      LoggerUtil.info('All in-memory queues initialized successfully');

      // Log queue manager initialization audit event
      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: null,
          action: 'QUEUE_MANAGER_INITIALIZED',
          ipAddress: 'system',
          status: 'SUCCESS',
          severity: 'LOW',
          timestamp: new Date().toISOString(),
          metadata: { queues: ['email', 'sms', 'audit'] },
        });
      } catch (auditError) {
        LoggerUtil.warn('Failed to send queue initialization audit event', {
          error: auditError.message,
        });
      }
    } catch (error) {
      LoggerUtil.error('Queue manager initialization failed', { error: error.message });

      try {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: null,
          action: 'QUEUE_MANAGER_INIT_FAILED',
          ipAddress: 'system',
          status: 'ERROR',
          severity: 'HIGH',
          timestamp: new Date().toISOString(),
          metadata: { error: error.message },
        });
      } catch (auditError) {
        LoggerUtil.error('Failed to send queue initialization failure audit event', {
          error: auditError.message,
        });
      }

      throw error;
    } finally {
      try {
        await AuditProducer.disconnect();
      } catch (disconnectError) {
        LoggerUtil.error('Producer disconnect failed', { error: disconnectError.message });
      }
    }
  }

  static async closeQueues() {
    try {
      queues.email.clear();
      queues.sms.clear();
      queues.audit.clear();
      LoggerUtil.info('All in-memory queues closed successfully');
    } catch (error) {
      LoggerUtil.error('Queue manager closure failed', { error: error.message });
      throw error;
    }
  }

  static getQueue(queueName) {
    try {
      const queue = queues[queueName] || null;
      if (!queue) {
        LoggerUtil.warn(`Queue '${queueName}' not found or not initialized`);
      }
      return queue;
    } catch (error) {
      LoggerUtil.error(`Error getting queue '${queueName}'`, { error: error.message });
      return null;
    }
  }

  static async getQueueHealth() {
    const health = {
      email: false,
      sms: false,
      audit: false,
      timestamp: new Date().toISOString(),
    };

    try {
      health.email = queues.email instanceof Map;
      health.sms = queues.sms instanceof Map;
      health.audit = queues.audit instanceof Map;
      return health;
    } catch (error) {
      LoggerUtil.error('Queue health check failed', { error: error.message });
      return health;
    }
  }

  static async enqueue(queueName, job) {
    try {
      if (!queues[queueName]) {
        throw new Error(`Queue ${queueName} does not exist`);
      }
      const jobId = Date.now().toString();
      queues[queueName].set(jobId, job);
      LoggerUtil.info(`Job enqueued to ${queueName}`, { jobId });
    } catch (error) {
      LoggerUtil.error(`Failed to enqueue job to ${queueName}`, { error: error.message });
      throw error;
    }
  }

  static async dequeue(queueName) {
    try {
      if (!queues[queueName]) {
        throw new Error(`Queue ${queueName} does not exist`);
      }
      const [jobId, job] = queues[queueName].entries().next().value || [];
      if (jobId) {
        queues[queueName].delete(jobId);
        LoggerUtil.info(`Job dequeued from ${queueName}`, { jobId });
        return job;
      }
      return null;
    } catch (error) {
      LoggerUtil.error(`Failed to dequeue job from ${queueName}`, { error: error.message });
      throw error;
    }
  }

  static async gracefulShutdown() {
    LoggerUtil.info('Starting graceful shutdown of queue manager...');
    try {
      await this.closeQueues();
      LoggerUtil.info('Queue manager graceful shutdown completed');
    } catch (error) {
      LoggerUtil.error('Error during graceful shutdown', { error: error.message });
      throw error;
    }
  }
}

export default QueueManager;