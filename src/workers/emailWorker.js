 
/**
 * email.worker.js
 * Professional-level Kafka consumer worker for email notifications in auth-service-phase3-kafka
 * Processes email events from Kafka
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import EmailConsumer from '../../kafka/consumers/email.consumer.js';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

class EmailWorker {
  static async start() {
    try {
      await EmailConsumer.start();
      LoggerUtil.info('Email worker started');
      
      // Log worker startup audit event
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'EMAIL_WORKER_STARTED',
        ipAddress: 'system',
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: { worker: 'email' },
      });
    } catch (error) {
      LoggerUtil.error('Email worker startup failed', { error: error.message });
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'EMAIL_WORKER_FAILED',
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
      await EmailConsumer.disconnect();
      LoggerUtil.info('Email worker stopped');
    } catch (error) {
      LoggerUtil.error('Email worker shutdown failed', { error: error.message });
      throw error;
    }
  }
}

export default EmailWorker;
 