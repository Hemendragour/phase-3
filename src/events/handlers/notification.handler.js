 
/**
 * notification.handler.js
 * Professional-level event handler for notification events in auth-service-phase3-kafka
 * Processes notification events and triggers actions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import NotificationProducer from '../../kafka/producers/notification.producer.js';
import LoggerUtil from '../../utils/logger.util.js';
import { EVENT_TYPES } from '../types/events.types.js';
import { v4 as uuidv4 } from 'uuid';

class NotificationHandler {
  constructor() {
    this.notificationProducer = NotificationProducer;
    this.bindHandlers();
  }

  bindHandlers() {
    // Note: Notification events are primarily handled by Kafka consumers (email.consumer.js, sms.consumer.js)
    // This handler can be used for local or synchronous notification processing if needed
    LoggerUtil.info('Notification event handlers bound (Kafka consumers handle primary processing)');
  }

  async handleNotificationRequest(userId, channels, template, data, ipAddress) {
    const event = {
      notificationId: uuidv4(),
      userId,
      channels,
      template,
      data,
      timestamp: new Date().toISOString(),
      ipAddress,
    };

    try {
      // Validate event
      if (!EVENT_TYPES.NOTIFICATION.includes(template)) {
        throw new Error(`Invalid notification template: ${template}`);
      }

      // Send to Kafka for async processing
      await this.notificationProducer.connect();
      await this.notificationProducer.sendNotificationEvent(event);
      LoggerUtil.info('Notification event sent to Kafka', { notificationId: event.notificationId, template });

    } catch (error) {
      LoggerUtil.error('Failed to handle notification request', { error: error.message, notificationId: event.notificationId });
      throw error;
    } finally {
      await this.notificationProducer.disconnect().catch((err) =>
        LoggerUtil.error('Notification producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default new NotificationHandler();
 
