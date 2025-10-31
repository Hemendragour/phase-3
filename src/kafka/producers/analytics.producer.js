 
/**
 * analytics.producer.js
 * Professional-level Kafka producer for analytics events in auth-service-phase3-kafka
 * Produces user behavior and system analytics
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseProducer from './base.producer.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class AnalyticsProducer extends BaseProducer {
  constructor() {
    super(topics.analyticsEvents.topic);
    this.serializer = new Serializer('analytics-event');
  }

  async sendAnalyticsEvent(event) {
    const serializedEvent = await this.serializer.serialize(event);
    await this.sendMessage([
      {
        key: event.userId || 'anonymous',
        value: serializedEvent,
      },
    ]);
  }
}

export default new AnalyticsProducer();
 
