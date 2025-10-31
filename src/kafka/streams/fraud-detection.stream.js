 
/**
 * fraud-detection.stream.js
 * Professional-level Kafka Streams for fraud detection in auth-service-phase3-kafka
 * Analyzes auth and user events for suspicious activity
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Kafka } from 'kafkajs';
import LoggerUtil from '../../utils/logger.util.js';
import kafkaConfig from '../config/kafka.config.js';
import topics from '../config/topics.js';
import StreamMetrics from '../metrics/stream.metrics.js';

class FraudDetectionStream {
  constructor() {
    this.kafka = new Kafka(kafkaConfig);
    this.stream = this.kafka.streams();
    this.metrics = new StreamMetrics('fraud-detection');
  }

  async start() {
    try {
      const authStream = this.stream
        .from(topics.authEvents.topic)
        .filter((event) => event.action === 'LOGIN_FAILED')
        .groupBy((event) => event.userId)
        .windowByTime(15 * 60 * 1000) // 15 minutes
        .count()
        .filter((count) => count >= 5)
        .to(topics.fraudDetection.topic);

      await authStream.run();
      LoggerUtil.info('Fraud detection stream started');
      this.metrics.recordStreamStarted();
    } catch (error) {
      LoggerUtil.error('Fraud detection stream failed', { error: error.message });
      this.metrics.recordStreamFailed();
      throw error;
    }
  }

  async stop() {
    await this.stream.stop();
    LoggerUtil.info('Fraud detection stream stopped');
  }
}

export default new FraudDetectionStream();
