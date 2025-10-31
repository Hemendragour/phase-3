 
/**
 * audit.consumer.js
 * Professional-level Kafka consumer for audit events in auth-service-phase3-kafka
 * Stores audit logs in MongoDB
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseConsumer from './base.consumer.js';
import { AuditLog } from '../../models/index.js';
import LoggerUtil from '../../utils/logger.util.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class AuditConsumer extends BaseConsumer {
  constructor() {
    super(topics.auditEvents.topic, 'audit-consumer-group');
    this.serializer = new Serializer('audit-event');
  }

  async start() {
    await this.connect();
    await this.run(async (message) => {
      const deserializedMessage = await this.serializer.deserialize(message);
      await AuditLog.logAction(deserializedMessage);
      LoggerUtil.info('Audit event processed', { eventId: deserializedMessage.eventId });
    });
  }
}

export default new AuditConsumer();
 
