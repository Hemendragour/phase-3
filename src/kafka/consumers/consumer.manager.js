 
/**
 * consumer.manager.js
 * Professional-level Kafka consumer manager for auth-service-phase3-kafka
 * Manages consumer lifecycle
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import EmailConsumer from './email.consumer.js';
import SMSConsumer from './sms.consumer.js';
import AuditConsumer from './audit.consumer.js';
import AnalyticsConsumer from './analytics.consumer.js';
import LoggerUtil from '../../utils/logger.util.js';

class ConsumerManager {
  constructor() {
    this.consumers = [
      EmailConsumer,
      SMSConsumer,
      AuditConsumer,
      AnalyticsConsumer,
    ];
  }

  async startAll() {
    try {
      await Promise.all(this.consumers.map((consumer) => consumer.start()));
      LoggerUtil.info('All Kafka consumers started');
    } catch (error) {
      LoggerUtil.error('Failed to start Kafka consumers', { error: error.message });
      throw error;
    }
  }

  async stopAll() {
    try {
      await Promise.all(this.consumers.map((consumer) => consumer.disconnect()));
      LoggerUtil.info('All Kafka consumers stopped');
    } catch (error) {
      LoggerUtil.error('Failed to stop Kafka consumers', { error: error.message });
      throw error;
    }
  }

  async healthCheck() {
    const health = {};
    for (const consumer of this.consumers) {
      health[consumer.groupId] = await consumer.consumer.describeGroup();
    }
    return health;
  }
}

export default new ConsumerManager();
 
