 
/**
 * topic.metrics.js
 * Professional-level Kafka topic metrics for auth-service-phase3-kafka
 * Collects metrics for topic performance
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Gauge } from 'prom-client';
import LoggerUtil from '../../utils/logger.util.js';

class TopicMetrics {
  constructor(topic) {
    this.topic = topic;
    this.partitionCount = new Gauge({
      name: 'kafka_topic_partition_count',
      help: 'Number of partitions for topic',
      labelNames: ['topic'],
    });
    this.messageRate = new Gauge({
      name: 'kafka_topic_message_rate',
      help: 'Rate of messages processed per second',
      labelNames: ['topic'],
    });
  }

  recordPartitionCount(count) {
    this.partitionCount.set({ topic: this.topic }, count);
    LoggerUtil.info('Topic partition count recorded', { topic: this.topic, count });
  }

  recordMessageRate(rate) {
    this.messageRate.set({ topic: this.topic }, rate);
    LoggerUtil.info('Topic message rate recorded', { topic: this.topic, rate });
  }
}

export default TopicMetrics;
 
