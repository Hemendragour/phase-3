 
/**
 * analytics.consumer.js
 * Professional-level Kafka consumer for analytics events in auth-service-phase3-kafka
 * Processes user behavior and system analytics
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseConsumer from './base.consumer.js';
import AnalyticsService from '../../services/analytics.service.js';
import LoggerUtil from '../../utils/logger.util.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class AnalyticsConsumer extends BaseConsumer {
  constructor() {
    super(topics.analyticsEvents.topic, 'analytics-consumer-group');
    this.serializer = new Serializer('analytics-event');
  }

  async start() {
    await this.connect();
    await this.run(async (message) => {
      const deserializedMessage = await this.serializer.deserialize(message);
      await AnalyticsService.processAnalyticsEvent(deserializedMessage);
      LoggerUtil.info('Analytics event processed', { eventId: deserializedMessage.eventId });
    });
  }
}

export default new AnalyticsConsumer();
 
