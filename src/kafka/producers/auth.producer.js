 
/**
 * auth.producer.js
 * Professional-level Kafka producer for authentication events in auth-service-phase3-kafka
 * Produces login, logout, and other auth events
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseProducer from './base.producer.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class AuthProducer extends BaseProducer {
  constructor() {
    super(topics.authEvents.topic);
    this.serializer = new Serializer('auth-event');
  }

  async sendAuthEvent(event) {
    const serializedEvent = await this.serializer.serialize(event);
    await this.sendMessage([
      {
        key: event.userId,
        value: serializedEvent,
      },
    ]);
  }
}

export default new AuthProducer();
 
