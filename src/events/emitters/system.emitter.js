 
/**
 * system.emitter.js
 * Professional-level event emitter for system events in auth-service-phase3-kafka
 * Emits system health and error events to Kafka and local listeners
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { EventEmitter } from 'events';
import AnalyticsProducer from '../../kafka/producers/analytics.producer.js';
import LoggerUtil from '../../utils/logger.util.js';
import { EVENT_TYPES } from '../types/events.types.js';
import { v4 as uuidv4 } from 'uuid';

class SystemEmitter extends EventEmitter {
  constructor() {
    super();
    this.producer = AnalyticsProducer;
  }

  async emitSystemEvent(action, metadata = {}) {
    const event = {
      eventId: uuidv4(),
      userId: null,
      action,
      ipAddress: 'system',
      timestamp: new Date().toISOString(),
      metadata,
    };

    try {
      // Validate event
      if (!EVENT_TYPES.SYSTEM.includes(action)) {
        throw new Error(`Invalid system event type: ${action}`);
      }

      // Emit locally
      this.emit(action, event);
      LoggerUtil.info('System event emitted locally', { eventId: event.eventId, action });

      // Send to Kafka
      await this.producer.connect();
      await this.producer.sendAnalyticsEvent(event);
      LoggerUtil.info('System event sent to Kafka', { eventId: event.eventId, action });
    } catch (error) {
      LoggerUtil.error('Failed to emit system event', { error: error.message, event });
      throw error;
    } finally {
      await this.producer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default new SystemEmitter();
 
