 
/**
 * base.consumer.js
 * Professional-level base Kafka consumer for auth-service-phase3-kafka
 * Provides reusable consumer functionality
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import pkg from 'kafkajs';
const { Kafka } = pkg; // ✅ Only Kafka is available, not "Consumer"
import LoggerUtil from '../../utils/logger.util.js';
import kafkaConfig from '../config/kafka.config.js';
import ConsumerMetrics from '../metrics/consumer.metrics.js';
import ErrorHandler from '../utils/error-handler.js';

export class BaseConsumer {
  constructor(topic, groupId) {
    this.topic = topic;
    this.groupId = groupId;
    this.kafka = new Kafka(kafkaConfig);
    this.consumer = this.kafka.consumer({ groupId });
    this.metrics = new ConsumerMetrics(this.topic, this.groupId);
  }

  async connect() {
    try {
      await this.consumer.connect();
      await this.consumer.subscribe({ topic: this.topic, fromBeginning: false });
      LoggerUtil.info(`Consumer connected for topic: ${this.topic}, group: ${this.groupId}`);
      this.metrics.recordConnectionSuccess();
    } catch (error) {
      LoggerUtil.error(`Consumer connection failed for topic: ${this.topic}`, { error: error.message });
      this.metrics.recordConnectionFailure();
      throw ErrorHandler.kafkaError(error, 'Consumer connection failed');
    }
  }

  async run(processMessage) {
    try {
      await this.consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          try {
            const value = JSON.parse(message.value.toString());
            await processMessage(value, partition);
            this.metrics.recordMessageProcessed();
          } catch (error) {
            LoggerUtil.error(`Failed to process message in topic: ${topic}`, { error: error.message });
            this.metrics.recordMessageFailed();
            throw ErrorHandler.kafkaError(error, 'Message processing failed');
          }
        },
      });
    } catch (error) {
      LoggerUtil.error(`Consumer run failed for topic: ${this.topic}`, { error: error.message });
      throw ErrorHandler.kafkaError(error, 'Consumer run failed');
    }
  }

  async disconnect() {
    try {
      await this.consumer.disconnect();
      LoggerUtil.info(`Consumer disconnected for topic: ${this.topic}, group: ${this.groupId}`);
    } catch (error) {
      LoggerUtil.error(`Consumer disconnection failed for topic: ${this.topic}`, { error: error.message });
      throw ErrorHandler.kafkaError(error, 'Consumer disconnection failed');
    }
  }
}

export default BaseConsumer;
 
