 
// /**
//  * base.producer.js
//  * Professional-level base Kafka producer for auth-service-phase3-kafka
//  * Provides reusable producer functionality
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import pkg from 'kafkajs'; const { Kafka } = pkg;


// import {  Producer } from 'kafkajs';
// import LoggerUtil from '../../utils/logger.util.js';
// import kafkaConfig from '../config/kafka.config.js';
// import ProducerMetrics from '../metrics/producer.metrics.js';
// import ErrorHandler from '../utils/error-handler.js';

// export class BaseProducer {
//   constructor(topic) {
//     this.topic = topic;
//     this.kafka = new Kafka(kafkaConfig);
//     this.producer = this.kafka.producer();
//     this.metrics = new ProducerMetrics(this.topic);
//   }

//   async connect() {
//     try {
//       await this.producer.connect();
//       LoggerUtil.info(`Producer connected for topic: ${this.topic}`);
//       this.metrics.recordConnectionSuccess();
//     } catch (error) {
//       LoggerUtil.error(`Producer connection failed for topic: ${this.topic}`, { error: error.message });
//       this.metrics.recordConnectionFailure();
//       throw ErrorHandler.kafkaError(error, 'Producer connection failed');
//     }
//   }

//   async sendMessage(messages) {
//     try {
//       await this.producer.send({
//         topic: this.topic,
//         messages: messages.map((msg) => ({
//           key: msg.key || null,
//           value: JSON.stringify(msg.value),
//         })),
//       });
//       LoggerUtil.info(`Messages sent to topic: ${this.topic}`, { messageCount: messages.length });
//       this.metrics.recordMessagesSent(messages.length);
//     } catch (error) {
//       LoggerUtil.error(`Failed to send messages to topic: ${this.topic}`, { error: error.message });
//       this.metrics.recordMessagesFailed(messages.length);
//       throw ErrorHandler.kafkaError(error, 'Message send failed');
//     }
//   }

//   async disconnect() {
//     try {
//       await this.producer.disconnect();
//       LoggerUtil.info(`Producer disconnected for topic: ${this.topic}`);
//     } catch (error) {
//       LoggerUtil.error(`Producer disconnection failed for topic: ${this.topic}`, { error: error.message });
//       throw ErrorHandler.kafkaError(error, 'Producer disconnection failed');
//     }
//   }
// }

// export default BaseProducer;
 

/**
 * base.producer.js
 * Professional-level base Kafka producer for auth-service-phase3-kafka
 * Provides reusable producer functionality
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import pkg from 'kafkajs';
const { Kafka } = pkg;

import LoggerUtil from '../../utils/logger.util.js';
import kafkaConfig from '../config/kafka.config.js';
import ProducerMetrics from '../metrics/producer.metrics.js';
import ErrorHandler from '../utils/error-handler.js';

export class BaseProducer {
  constructor(topic) {
    this.topic = topic;
    this.kafka = new Kafka(kafkaConfig);
    this.producer = this.kafka.producer();
    this.metrics = new ProducerMetrics(this.topic);
  }

  async connect() {
    try {
      await this.producer.connect();
      LoggerUtil.info(`Producer connected for topic: ${this.topic}`);
      this.metrics.recordConnectionSuccess();
    } catch (error) {
      LoggerUtil.error(`Producer connection failed for topic: ${this.topic}`, { error: error.message });
      this.metrics.recordConnectionFailure();
      throw ErrorHandler.kafkaError(error, 'Producer connection failed');
    }
  }

  async sendMessage(messages) {
    try {
      await this.producer.send({
        topic: this.topic,
        messages: messages.map((msg) => ({
          key: msg.key || null,
          value: JSON.stringify(msg.value),
        })),
      });
      LoggerUtil.info(`Messages sent to topic: ${this.topic}`, { messageCount: messages.length });
      this.metrics.recordMessagesSent(messages.length);
    } catch (error) {
      LoggerUtil.error(`Failed to send messages to topic: ${this.topic}`, { error: error.message });
      this.metrics.recordMessagesFailed(messages.length);
      throw ErrorHandler.kafkaError(error, 'Message send failed');
    }
  }

  async disconnect() {
    try {
      await this.producer.disconnect();
      LoggerUtil.info(`Producer disconnected for topic: ${this.topic}`);
    } catch (error) {
      LoggerUtil.error(`Producer disconnection failed for topic: ${this.topic}`, { error: error.message });
      throw ErrorHandler.kafkaError(error, 'Producer disconnection failed');
    }
  }
}

export default BaseProducer;
