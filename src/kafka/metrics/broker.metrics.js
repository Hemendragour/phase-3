 
/**
 * broker.metrics.js
 * Professional-level Kafka broker metrics for auth-service-phase3-kafka
 * Collects metrics for Prometheus/Grafana
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Gauge, Counter } from 'prom-client';
import LoggerUtil from '../../utils/logger.util.js';

class BrokerMetrics {
  constructor() {
    this.brokerConnections = new Gauge({
      name: 'kafka_broker_connections',
      help: 'Number of active Kafka broker connections',
      labelNames: ['broker'],
    });
    this.brokerErrors = new Counter({
      name: 'kafka_broker_errors_total',
      help: 'Total number of Kafka broker errors',
      labelNames: ['broker', 'error_type'],
    });
  }

  recordConnection(broker) {
    this.brokerConnections.inc({ broker });
    LoggerUtil.info('Broker connection recorded', { broker });
  }

  recordError(broker, errorType) {
    this.brokerErrors.inc({ broker, errorType });
    LoggerUtil.error('Broker error recorded', { broker, errorType });
  }
}

export default new BrokerMetrics();
 
