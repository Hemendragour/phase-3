
 
/**
 * kafka.spans.js
 * Professional-level span definitions for Kafka operations in auth-service-phase3-kafka
 * Creates spans for Kafka producer/consumer actions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

function traceKafkaOperation(operationName, topic, callback) {
  return tracer.startActiveSpan(`kafka.${operationName}`, async (span) => {
    try {
      span.setAttribute('messaging.system', 'kafka');
      span.setAttribute('messaging.kafka.topic', topic);
      const result = await callback(span);
      span.setStatus({ code: 1 }); // STATUS_OK
      LoggerUtil.info('Kafka span recorded', { operationName, topic, spanId: span.spanContext().spanId });
      return result;
    } catch (error) {
      span.setStatus({ code: 2, message: error.message }); // STATUS_ERROR
      span.recordException(error);
      LoggerUtil.error('Kafka span error', { operationName, topic, error: error.message });
      throw error;
    } finally {
      span.end();
    }
  });
}

export { traceKafkaOperation };
 
