 
/**
 * producer.metrics.js
 * Professional-level Kafka producer metrics for auth-service-phase3-kafka
 * Collects metrics for producers
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Counter, Gauge, register } from 'prom-client';

class ProducerMetrics {
  // Static metrics - shared across all instances
  static messagesSent = null;
  static messagesFailed = null;
  static connectionStatus = null;
  static initialized = false;

  constructor(topic) {
    this.topic = topic;
    
    // Initialize metrics only once
    if (!ProducerMetrics.initialized) {
      this.initializeMetrics();
      ProducerMetrics.initialized = true;
    }
    
    // Use the static metrics
    this.messagesSent = ProducerMetrics.messagesSent;
    this.messagesFailed = ProducerMetrics.messagesFailed;
    this.connectionStatus = ProducerMetrics.connectionStatus;
  }

  initializeMetrics() {
    try {
      // Check if metrics already exist and remove them
      const existingMetrics = [
        'kafka_producer_messages_sent_total',
        'kafka_producer_messages_failed_total', 
        'kafka_producer_connection_status'
      ];

      existingMetrics.forEach(metricName => {
        try {
          register.removeSingleMetric(metricName);
        } catch (error) {
          // Metric doesn't exist, ignore
        }
      });

      // Create new metrics
      ProducerMetrics.messagesSent = new Counter({
        name: 'kafka_producer_messages_sent_total',
        help: 'Total number of messages sent by producer',
        labelNames: ['topic'],
      });

      ProducerMetrics.messagesFailed = new Counter({
        name: 'kafka_producer_messages_failed_total', 
        help: 'Total number of messages failed by producer',
        labelNames: ['topic'],
      });

      ProducerMetrics.connectionStatus = new Gauge({
        name: 'kafka_producer_connection_status',
        help: 'Producer connection status (1 = connected, 0 = disconnected)',
        labelNames: ['topic'],
      });

      console.log('Producer metrics initialized successfully');
    } catch (error) {
      console.error('Failed to initialize producer metrics', error);
    }
  }

  recordMessagesSent(count = 1) {
    try {
      this.messagesSent.inc({ topic: this.topic }, count);
      console.log('Producer messages sent', { topic: this.topic, count });
    } catch (error) {
      console.error('Failed to record messages sent', error);
    }
  }

  recordMessagesFailed(count = 1) {
    try {
      this.messagesFailed.inc({ topic: this.topic }, count);
      console.error('Producer messages failed', { topic: this.topic, count });
    } catch (error) {
      console.error('Failed to record messages failed', error);
    }
  }

  recordConnectionSuccess() {
    try {
      this.connectionStatus.set({ topic: this.topic }, 1);
      console.log('Producer connection successful', { topic: this.topic });
    } catch (error) {
      console.error('Failed to record connection success', error);
    }
  }

  recordConnectionFailure() {
    try {
      this.connectionStatus.set({ topic: this.topic }, 0);
      console.error('Producer connection failed', { topic: this.topic });
    } catch (error) {
      console.error('Failed to record connection failure', error);
    }
  }

  // Static method to clear all metrics (useful for development)
  static clearMetrics() {
    try {
      register.clear();
      ProducerMetrics.initialized = false;
      console.log('All producer metrics cleared');
    } catch (error) {
      console.error('Failed to clear metrics', error);
    }
  }
}

export default ProducerMetrics;
