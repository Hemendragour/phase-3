 
/**
 * notification.producer.js
 * Professional-level Kafka producer for notification events in auth-service-phase3-kafka
 * Produces email, SMS, and web notifications
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseProducer from './base.producer.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class NotificationProducer extends BaseProducer {
  constructor() {
    super(topics.notificationEvents.topic);
    this.serializer = new Serializer('notification-event');
  }

  async sendNotificationEvent(event) {
    const serializedEvent = await this.serializer.serialize(event);
    await this.sendMessage([
      {
        key: event.notificationId,
        value: serializedEvent,
      },
    ]);
  }
}

export default new NotificationProducer();
 
