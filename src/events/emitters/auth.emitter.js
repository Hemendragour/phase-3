 
/**
 * auth.emitter.js
 * Professional-level event emitter for authentication events in auth-service-phase3-kafka
 * Emits auth events to Kafka and local listeners
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { EventEmitter } from 'events';
import AuthProducer from '../../kafka/producers/auth.producer.js';
import LoggerUtil from '../../utils/logger.util.js';
import { EVENT_TYPES } from '../types/events.types.js';
import { v4 as uuidv4 } from 'uuid';

class AuthEmitter extends EventEmitter {
  constructor() {
    super();
    this.producer = AuthProducer;
  }

  async emitAuthEvent(userId, action, ipAddress, metadata = {}) {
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
      if (!EVENT_TYPES.AUTH.includes(action)) {
        throw new Error(`Invalid auth event type: ${action}`);
      }

      // Emit locally
      this.emit(action, event);
      LoggerUtil.info('Auth event emitted locally', { eventId: event.eventId, action });

      // Send to Kafka
      await this.producer.connect();
      await this.producer.sendAuthEvent(event);
      LoggerUtil.info('Auth event sent to Kafka', { eventId: event.eventId, action });
    } catch (error) {
      LoggerUtil.error('Failed to emit auth event', { error: error.message, event });
      throw error;
    } finally {
      await this.producer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default new AuthEmitter();
 
