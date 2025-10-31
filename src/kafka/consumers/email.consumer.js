 
/**
 * email.consumer.js
 * Professional-level Kafka consumer for email processing in auth-service-phase3-kafka
 * Processes email notification events
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseConsumer from './base.consumer.js';
// import NotificationService from '../../services/notification.service.js';
import LoggerUtil from '../../utils/logger.util.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class EmailConsumer extends BaseConsumer {
  constructor() {
    super(topics.notificationEvents.topic, 'email-consumer-group');
    this.serializer = new Serializer('notification-event');
  }

  async start() {
    await this.connect();
    await this.run(async (message) => {
      const deserializedMessage = await this.serializer.deserialize(message);
      if (deserializedMessage.channels.includes('email')) {
        // await NotificationService.sendEmailNotification(deserializedMessage);
        LoggerUtil.info('Email notification processed', { notificationId: deserializedMessage.notificationId });
      }
    });
  }
}

export default new EmailConsumer();
 
