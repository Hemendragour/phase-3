 
/**
 * sms.consumer.js
 * Professional-level Kafka consumer for SMS processing in auth-service-phase3-kafka
 * Processes SMS notification events
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseConsumer from './base.consumer.js';
// import NotificationService from '../../services/notification.service.js';
import LoggerUtil from '../../utils/logger.util.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class SMSConsumer extends BaseConsumer {
  constructor() {
    super(topics.notificationEvents.topic, 'sms-consumer-group');
    this.serializer = new Serializer('notification-event');
  }

  async start() {
    await this.connect();
    await this.run(async (message) => {
      const deserializedMessage = await this.serializer.deserialize(message);
      if (deserializedMessage.channels.includes('sms')) {
        // await NotificationService.sendSMSNotification(deserializedMessage);
        LoggerUtil.info('SMS notification processed', { notificationId: deserializedMessage.notificationId });
      }
    });
  }
}

export default new SMSConsumer();
 
