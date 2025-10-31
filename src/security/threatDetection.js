 
/**
 * threatDetection.js
 * Professional-level threat detection for auth-service-phase3-kafka
 * Analyzes audit and fraud events for threats
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import AuditConsumer from '../kafka/consumers/audit.consumer.js';
import NotificationProducer from '../kafka/producers/notification.producer.js';

class ThreatDetection {
  static async initialize() {
    try {
      await AuditConsumer.start();
      AuditConsumer.run(async (event) => {
        if (['GEO_ANOMALY', 'NEW_DEVICE', 'RAPID_LOGIN'].includes(event.action)) {
          await NotificationProducer.connect();
          await NotificationProducer.sendNotificationEvent({
            notificationId: require('uuid').v4(),
            userId: event.userId,
            channels: ['email', 'sms'],
            template: 'security-alert',
            data: { action: event.action, timestamp: event.timestamp },
          });
          LoggerUtil.warn('Threat detected', { userId: event.userId, action: event.action });
        }
      });
      LoggerUtil.info('Threat detection initialized');
    } catch (error) {
      LoggerUtil.error('Threat detection initialization failed', { error: error.message });
      throw error;
    }
  }
}

export default ThreatDetection;
 
