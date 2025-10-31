 
/**
 * audit.worker.js
 * Professional-level Kafka consumer worker for audit events in auth-service-phase3-kafka
 * Processes audit events for MongoDB storage
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import AuditConsumer from '../../kafka/consumers/audit.consumer.js';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

class AuditWorker {
  static async start() {
    try {
      await AuditConsumer.start();
      LoggerUtil.info('Audit worker started');
      
      // Log worker startup audit event
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'AUDIT_WORKER_STARTED',
        ipAddress: 'system',
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: { worker: 'audit' },
      });
    } catch (error) {
      LoggerUtil.error('Audit worker startup failed', { error: error.message });
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'AUDIT_WORKER_FAILED',
        ipAddress: 'system',
        status: 'ERROR',
        severity: 'HIGH',
        timestamp: new Date().toISOString(),
        metadata: { error: error.message },
      });
      throw error;
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }

  static async stop() {
    try {
      await AuditConsumer.disconnect();
      LoggerUtil.info('Audit worker stopped');
    } catch (error) {
      LoggerUtil.error('Audit worker shutdown failed', { error: error.message });
      throw error;
    }
  }
}

export default AuditWorker;
 