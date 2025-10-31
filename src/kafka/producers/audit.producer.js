 
/**
 * audit.producer.js
 * Professional-level Kafka producer for audit events in auth-service-phase3-kafka
 * Produces audit logs for security events
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import BaseProducer from './base.producer.js';
// import topics from '../config/topics.js';
// import Serializer from '../utils/serializer.js';

// class AuditProducer extends BaseProducer {
//   constructor() {
//     super(topics.auditEvents.topic);
//     this.serializer = new Serializer('audit-event');
//   }

//   async sendAuditEvent(event) {
//     const serializedEvent = await this.serializer.serialize(event);
//     await this.sendMessage([
//       {
//         key: event.userId || 'anonymous',
//         value: serializedEvent,
//       },
//     ]);
//   }
// }

// export default new AuditProducer();
 

/**
 * audit.producer.js
 * Professional-level Kafka producer for audit events in auth-service-phase3-kafka
 * Produces audit logs for security events
 * Compliant with NIST 800-63B and OWASP guidelines
 */
import BaseProducer from './base.producer.js';
import topics from '../config/topics.js';
// import Serializer from '../utils/serializer.js'; // Disabled for production stability

class AuditProducer extends BaseProducer {
  constructor() {
    super(topics.auditEvents.topic);
    // this.serializer = new Serializer('audit-event'); // Disabled
  }

  async sendAuditEvent(event) {
    // Simple JSON serialization instead of Schema Registry
    const serializedEvent = JSON.stringify({
      ...event,
      timestamp: event.timestamp || new Date().toISOString(),
      version: '1.0',
      service: 'auth-service-phase3'
    });

    await this.sendMessage([
      {
        key: event.userId || 'anonymous',
        value: serializedEvent,
      },
    ]);
  }
}

export default new AuditProducer();
