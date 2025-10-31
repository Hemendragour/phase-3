 
/**
 * analytics.worker.js
 * Professional-level Kafka consumer worker for analytics events in auth-service-phase3-kafka
 * Processes analytics events for MongoDB storage
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import AnalyticsConsumer from '../../kafka/consumers/analytics.consumer.js';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

class AnalyticsWorker {
  static async start() {
    try {
      await AnalyticsConsumer.start();
      LoggerUtil.info('Analytics worker started');
      
      // Log worker startup audit event
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'ANALYTICS_WORKER_STARTED',
        ipAddress: 'system',
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: { worker: 'analytics' },
      });
    } catch (error) {
      LoggerUtil.error('Analytics worker startup failed', { error: error.message });
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'ANALYTICS_WORKER_FAILED',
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
      await AnalyticsConsumer.disconnect();
      LoggerUtil.info('Analytics worker stopped');
    } catch (error) {
      LoggerUtil.error('Analytics worker shutdown failed', { error: error.message });
      throw error;
    }
  }
}

export default AnalyticsWorker;
 