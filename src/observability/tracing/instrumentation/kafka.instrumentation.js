 
/**
 * kafka.instrumentation.js
 * Professional-level Kafka instrumentation for auth-service-phase3-kafka
 * Traces Kafka producer and consumer messages
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { KafkaJsInstrumentation } from '@opentelemetry/instrumentation-kafkajs';
import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

const kafkaInstrumentation = new KafkaJsInstrumentation({
  producerHook: (span, topic, message) => {
    span.setAttribute('messaging.kafka.topic', topic);
    span.setAttribute('messaging.kafka.partition', message.partition || 'unknown');
    LoggerUtil.info('Kafka producer message traced', { spanId: span.spanContext().spanId, topic });
  },
  consumerHook: (span, topic, message) => {
    span.setAttribute('messaging.kafka.topic', topic);
    span.setAttribute('messaging.kafka.offset', message.offset);
    LoggerUtil.info('Kafka consumer message traced', { spanId: span.spanContext().spanId, topic });
  },
});

function initializeKafkaInstrumentation() {
  try {
    kafkaInstrumentation.enable();
    LoggerUtil.info('Kafka instrumentation enabled');
  } catch (error) {
    LoggerUtil.error('Kafka instrumentation failed', { error: error.message });
    throw error;
  }
}

export { kafkaInstrumentation, initializeKafkaInstrumentation };
 
