 
/**
 * user.emitter.js
 * Professional-level event emitter for user events in auth-service-phase3-kafka
 * Emits user events to Kafka and local listeners
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { EventEmitter } from 'events';
import UserProducer from '../../kafka/producers/user.producer.js';
import LoggerUtil from '../../utils/logger.util.js';
import { EVENT_TYPES } from '../types/events.types.js';
import { v4 as uuidv4 } from 'uuid';

class UserEmitter extends EventEmitter {
  constructor() {
    super();
    this.producer = UserProducer;
  }

  async emitUserEvent(userId, action, ipAddress, metadata = {}) {
    const event = {
      eventId: uuidv4(),
      userId,
      action,
      ipAddress,
      timestamp: new Date().toISOString(),
      metadata,
    };

    try {
      // Validate event
      if (!EVENT_TYPES.USER.includes(action)) {
        throw new Error(`Invalid user event type: ${action}`);
      }

      // Emit locally
      this.emit(action, event);
      LoggerUtil.info('User event emitted locally', { eventId: event.eventId, action });

      // Send to Kafka
      await this.producer.connect();
      await this.producer.sendUserEvent(event);
      LoggerUtil.info('User event sent to Kafka', { eventId: event.eventId, action });
    } catch (error) {
      LoggerUtil.error('Failed to emit user event', { error: error.message, event });
      throw error;
    } finally {
      await this.producer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default new UserEmitter();
 
