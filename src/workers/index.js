
// /**
//  * index.js
//  * Professional-level worker manager for auth-service-phase3-kafka
//  * Manages lifecycle of Kafka and legacy workers
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import EmailWorker from './kafka-workers/email.worker.js';
// import SMSWorker from './kafka-workers/sms.worker.js';
// import AuditWorker from './kafka-workers/audit.worker.js';
// import AnalyticsWorker from './kafka-workers/analytics.worker.js';
// import LegacyEmailWorker from './legacy-workers/emailWorker.js';
// import LegacySMSWorker from './legacy-workers/smsWorker.js';
// import LegacyAuditWorker from './legacy-workers/auditWorker.js';
// import LegacyCleanupWorker from './legacy-workers/cleanupWorker.js';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// class WorkerManager {
//   static async startWorkers() {
//     try {
//       await Promise.all([
//         // Start Kafka-based workers
//         EmailWorker.start(),
//         SMSWorker.start(),
//         AuditWorker.start(),
//         AnalyticsWorker.start(),
//         // Start legacy workers
//         LegacyEmailWorker.start(),
//         LegacySMSWorker.start(),
//         LegacyAuditWorker.start(),
//         LegacyCleanupWorker.start(),
//       ]);
//       LoggerUtil.info('All workers started successfully');

//       // Log worker manager startup audit event
//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'WORKER_MANAGER_STARTED',
//         ipAddress: 'system',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         timestamp: new Date().toISOString(),
//         metadata: { workers: ['email', 'sms', 'audit', 'analytics', 'legacy-email', 'legacy-sms', 'legacy-audit', 'legacy-cleanup'] },
//       });
//     } catch (error) {
//       LoggerUtil.error('Worker manager startup failed', { error: error.message });
//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'WORKER_MANAGER_FAILED',
//         ipAddress: 'system',
//         status: 'ERROR',
//         severity: 'HIGH',
//         timestamp: new Date().toISOString(),
//         metadata: { error: error.message },
//       });
//       throw error;
//     } finally {
//       await AuditProducer.disconnect().catch((err) =>
//         LoggerUtil.error('Producer disconnect failed', { error: err.message })
//       );
//     }
//   }

//   static async stopWorkers() {
//     try {
//       await Promise.all([
//         EmailWorker.stop(),
//         SMSWorker.stop(),
//         AuditWorker.stop(),
//         AnalyticsWorker.stop(),
//         LegacyEmailWorker.stop(),
//         LegacySMSWorker.stop(),
//         LegacyAuditWorker.stop(),
//         LegacyCleanupWorker.stop(),
//       ]);
//       LoggerUtil.info('All workers stopped successfully');
//     } catch (error) {
//       LoggerUtil.error('Worker manager shutdown failed', { error: error.message });
//       throw error;
//     }
//   }
// }

// export default WorkerManager;



// src/workers/index.js
import EmailWorker from './kafka-workers/emailWorker.js';
import SmsWorker from './kafka-workers/smsWorker.js';
import AuditWorker from './kafka-workers/auditWorker.js';
import AnalyticsWorker from './kafka-workers/analyticsWorker.js';
import WorkerManager from './WorkerManager.js';

export default {
  EmailWorker,
  SmsWorker,
  AuditWorker,
  AnalyticsWorker,
  WorkerManager
};
