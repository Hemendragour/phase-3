
/**
 * consumer.metrics.js
 * Professional-level Kafka consumer metrics for auth-service-phase3-kafka
 * Collects metrics for consumer groups
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import { Counter, Gauge } from 'prom-client';
// import LoggerUtil from '../../utils/logger.util.js';

// class ConsumerMetrics {
//   constructor(topic, groupId) {
//     this.topic = topic;
//     this.groupId = groupId;
//     this.messagesProcessed = new Counter({
//       name: 'kafka_consumer_messages_processed_total',
//       help: 'Total number of messages processed by consumer',
//       labelNames: ['topic', 'group_id'],
//     });
//     this.messagesFailed = new Counter({
//       name: 'kafka_consumer_messages_failed_total',
//       help: 'Total number of messages failed by consumer',
//       labelNames: ['topic', 'group_id'],
//     });
//     this.connectionStatus = new Gauge({
//       name: 'kafka_consumer_connection_status',
//       help: 'Consumer connection status (1 = connected, 0 = disconnected)',
//       labelNames: ['topic', 'group_id'],
//     });
//   }

//   recordMessageProcessed() {
//     this.messagesProcessed.inc({ topic: this.topic, group_id: this.groupId });
//     LoggerUtil.info('Consumer message processed', { topic: this.topic, groupId: this.groupId });
//   }

//   recordMessageFailed() {
//     this.messagesFailed.inc({ topic: this.topic, group_id: this.groupId });
//     LoggerUtil.error('Consumer message failed', { topic: this.topic, groupId: this.groupId });
//   }

//   recordConnectionSuccess() {
//     this.connectionStatus.set({ topic: this.topic, group_id: this.groupId }, 1);
//     LoggerUtil.info('Consumer connection successful', { topic: this.topic, groupId: this.groupId });
//   }

//   recordConnectionFailure() {
//     this.connectionStatus.set({ topic: this.topic, group_id: this.groupId }, 0);
//     LoggerUtil.error('Consumer connection failed', { topic: this.topic, groupId: this.groupId });
//   }
// }

// export default ConsumerMetrics;



import { Counter, Gauge, register } from 'prom-client';

class ConsumerMetrics {
  // Static metrics - shared across all instances
  static messagesProcessed = null;
  static messagesFailed = null;
  static connectionStatus = null;
  static initialized = false;

  constructor(topic) {
    this.topic = topic;

    // Initialize metrics only once
    if (!ConsumerMetrics.initialized) {
      this.initializeMetrics();
      ConsumerMetrics.initialized = true;
    }

    // Use the static metrics
    this.messagesProcessed = ConsumerMetrics.messagesProcessed;
    this.messagesFailed = ConsumerMetrics.messagesFailed;
    this.connectionStatus = ConsumerMetrics.connectionStatus;
  }

  initializeMetrics() {
    try {
      // Check if metrics already exist and remove them
      const existingMetrics = [
        'kafka_consumer_messages_processed_total',
        'kafka_consumer_messages_failed_total',
        'kafka_consumer_connection_status'
      ];

      existingMetrics.forEach(metricName => {
        try {
          register.removeSingleMetric(metricName);
        } catch (error) {
          // Metric doesn't exist, ignore
        }
      });

      // Create new metrics
      ConsumerMetrics.messagesProcessed = new Counter({
        name: 'kafka_consumer_messages_processed_total',
        help: 'Total number of messages processed by consumer',
        labelNames: ['topic'],
      });

      ConsumerMetrics.messagesFailed = new Counter({
        name: 'kafka_consumer_messages_failed_total',
        help: 'Total number of messages failed by consumer',
        labelNames: ['topic'],
      });

      ConsumerMetrics.connectionStatus = new Gauge({
        name: 'kafka_consumer_connection_status',
        help: 'Consumer connection status (1 = connected, 0 = disconnected)',
        labelNames: ['topic'],
      });

      console.log('Consumer metrics initialized successfully');
    } catch (error) {
      console.error('Failed to initialize consumer metrics', error);
    }
  }

  recordMessagesProcessed(count = 1) {
    try {
      this.messagesProcessed.inc({ topic: this.topic }, count);
      console.log('Consumer messages processed', { topic: this.topic, count });
    } catch (error) {
      console.error('Failed to record messages processed', error);
    }
  }

  recordMessagesFailed(count = 1) {
    try {
      this.messagesFailed.inc({ topic: this.topic }, count);
      console.error('Consumer messages failed', { topic: this.topic, count });
    } catch (error) {
      console.error('Failed to record messages failed', error);
    }
  }

  recordConnectionSuccess() {
    try {
      this.connectionStatus.set({ topic: this.topic }, 1);
      console.log('Consumer connection successful', { topic: this.topic });
    } catch (error) {
      console.error('Failed to record connection success', error);
    }
  }

  recordConnectionFailure() {
    try {
      this.connectionStatus.set({ topic: this.topic }, 0);
      console.error('Consumer connection failed', { topic: this.topic });
    } catch (error) {
      console.error('Failed to record connection failure', error);
    }
  }

  // Static method to clear all metrics
  static clearMetrics() {
    try {
      register.clear();
      ConsumerMetrics.initialized = false;
      console.log('All consumer metrics cleared');
    } catch (error) {
      console.error('Failed to clear metrics', error);
    }
  }
}

export default ConsumerMetrics;
