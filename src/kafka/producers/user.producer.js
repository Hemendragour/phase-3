 
/**
 * user.producer.js
 * Professional-level Kafka producer for user events in auth-service-phase3-kafka
 * Produces user profile updates, deletions, etc.
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import BaseProducer from './base.producer.js';
import topics from '../config/topics.js';
import Serializer from '../utils/serializer.js';

class UserProducer extends BaseProducer {
  constructor() {
    super(topics.userEvents.topic);
    this.serializer = new Serializer('user-event');
  }

  async sendUserEvent(event) {
    const serializedEvent = await this.serializer.serialize(event);
    await this.sendMessage([
      {
        key: event.userId,
        value: serializedEvent,
      },
    ]);
  }
}

export default new UserProducer();
 
