 
/**
 * kafka.collector.js
 * Professional-level Kafka metrics collector for auth-service-phase3-kafka
 * Tracks Kafka message processing metrics
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { kafkaMessageLatency } from '../custom-metrics.js';
import LoggerUtil from '../../utils/logger.util.js';
import { traceKafkaOperation } from '../../observability/tracing/spans/kafka.spans.js';

function collectKafkaMetrics(topic, callback) {
  return traceKafkaOperation('process_message', topic, async (span) => {
    const startTime = process.hrtime();
    try {
      const result = await callback();
      const [seconds, nanoseconds] = process.hrtime(startTime);
      const duration = seconds + nanoseconds / 1e9;
      
      kafkaMessageLatency.labels({ topic }).observe(duration);
      LoggerUtil.info('Kafka message metric collected', { topic, duration });
      return result;
    } catch (error) {
      LoggerUtil.error('Kafka metric collection failed', { topic, error: error.message });
      throw error;
    }
  });
}

export { collectKafkaMetrics };
 
