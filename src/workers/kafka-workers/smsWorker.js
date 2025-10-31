 
/**
 * sms.worker.js
 * Professional-level Kafka consumer worker for SMS notifications in auth-service-phase3-kafka
 * Processes SMS events from Kafka
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import SMSConsumer from '../../kafka/consumers/sms.consumer.js';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

class SMSWorker {
  static async start() {
    try {
      await SMSConsumer.start();
      LoggerUtil.info('SMS worker started');
      
      // Log worker startup audit event
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'SMS_WORKER_STARTED',
        ipAddress: 'system',
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: { worker: 'sms' },
      });
    } catch (error) {
      LoggerUtil.error('SMS worker startup failed', { error: error.message });
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'SMS_WORKER_FAILED',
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
      await SMSConsumer.disconnect();
      LoggerUtil.info('SMS worker stopped');
    } catch (error) {
      LoggerUtil.error('SMS worker shutdown failed', { error: error.message });
      throw error;
    }
  }
}

export default SMSWorker;
 