 
// /**
//  * kafka.util.js
//  * Professional-level Kafka utility for auth-service-phase3-kafka
//  * Provides producer and consumer functions for event handling
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { Kafka } from 'kafkajs';
// import logger from './logger.util.js';
// import { AuditLog } from '../models/index.js';
// import kafkaConfig from '../config/messaging/kafka.config.js';
// import constants from './constants.util.js';

// // Initialize Kafka client
// const kafka = new Kafka({
//   clientId: kafkaConfig.clientId,
//   brokers: kafkaConfig.brokers,
//   ssl: kafkaConfig.ssl,
//   sasl: kafkaConfig.sasl,
//   retry: {
//     maxRetryTime: 30000,
//     initialRetryTime: 300,
//     retries: 10,
//   },
// });

// class KafkaUtil {
//   // Initialize producer
//   static producer = kafka.producer({
//     allowAutoTopicCreation: true,
//     idempotent: true,
//     maxInFlightRequests: 5,
//     transactionTimeout: 30000,
//   });

//   // Initialize consumer
//   static consumer = kafka.consumer({
//     groupId: kafkaConfig.consumerGroup,
//     allowAutoTopicCreation: true,
//     maxInFlightRequests: 100,
//   });

//   // Connect producer
//   static async connectProducer() {
//     try {
//       await this.producer.connect();
//       logger.info('Kafka producer connected', { clientId: kafkaConfig.clientId });
//     } catch (error) {
//       logger.error('Kafka producer connection failed', { error: error.message });
//       throw error;
//     }
//   }

//   // Send message to Kafka topic
//   static async sendMessage(topic, message, key = null) {
//     try {
//       if (!topic || !message) throw new Error('Topic and message are required');

//       const serializedMessage = JSON.stringify(message);
//       await this.producer.send({
//         topic,
//         messages: [{ key: key || null, value: serializedMessage }],
//       });

//       await AuditLog.logAction({
//         userId: message.userId || null,
//         action: 'KAFKA_MESSAGE_SENT',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { topic, messageId: message.id || key },
//       });

//       logger.info('Kafka message sent', { topic, key });
//       return true;
//     } catch (error) {
//       logger.error('Kafka message send failed', { error: error.message, topic });
//       throw error;
//     }
//   }

//   // Subscribe to topic and handle messages
//   static async subscribeToTopic(topic, handler) {
//     try {
//       if (!topic || !handler) throw new Error('Topic and handler are required');

//       await this.consumer.connect();
//       await this.consumer.subscribe({ topic, fromBeginning: false });

//       await this.consumer.run({
//         eachMessage: async ({ topic, partition, message }) => {
//           try {
//             const parsed = JSON.parse(message.value.toString());
//             await handler(parsed);
//             logger.info('Kafka message processed', { topic, partition, offset: message.offset });
//           } catch (error) {
//             logger.error('Kafka message processing failed', {
//               error: error.message,
//               topic,
//               partition,
//               offset: message.offset,
//             });
//             await AuditLog.logAction({
//               userId: null,
//               action: 'KAFKA_MESSAGE_PROCESSING_FAILED',
//               status: 'FAILED',
//               severity: 'MEDIUM',
//               metadata: { topic, partition, offset: message.offset, error: error.message },
//             });
//           }
//         },
//       });

//       logger.info('Subscribed to Kafka topic', { topic });
//     } catch (error) {
//       logger.error('Kafka subscription failed', { error: error.message, topic });
//       throw error;
//     }
//   }

//   // Send audit event
//   static async sendAuditEvent(event) {
//     return this.sendMessage(constants.KAFKA_TOPICS.AUDIT, event, event.id || null);
//   }

//   // Send notification event
//   static async sendNotificationEvent(event) {
//     return this.sendMessage(constants.KAFKA_TOPICS.NOTIFICATION, event, event.notificationId || null);
//   }
// }

// export default KafkaUtil;
 

/**
 * kafka.util.js
 * Professional-level Kafka utility for auth-service-phase3-kafka
 * Provides producer and consumer functions for event handling
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Kafka } from 'kafkajs';
import LoggerUtil from './logger.util.js';
import AuditLog from '../models/AuditLog.js';
import kafkaConfig from '../kafka/config/kafka.config.js';
import constants from './constants.util.js';
import { 
  incrementKafkaProducerError,
  recordKafkaLatency 
} from '../observability/metrics/custom-metrics.js';

// Initialize logger instance
const logger = new LoggerUtil();

// Initialize Kafka client
const kafka = new Kafka({
  clientId: kafkaConfig.clientId,
  brokers: kafkaConfig.brokers,
  ssl: kafkaConfig.ssl,
  sasl: kafkaConfig.sasl,
  retry: {
    maxRetryTime: 30000,
    initialRetryTime: 300,
    retries: 10,
  },
  connectionTimeout: 10000,
  requestTimeout: 30000,
});

class KafkaUtil {
  // Producer instance
  static producer = null;
  static producerConnected = false;

  // Consumer instances map
  static consumers = new Map();

  // Initialize producer (lazy initialization)
  static async getProducer() {
    if (!this.producer) {
      this.producer = kafka.producer({
        allowAutoTopicCreation: false, // Should be false in production
        idempotent: true,
        maxInFlightRequests: 5,
        transactionTimeout: 30000,
        compression: kafkaConfig.compression || 'gzip',
      });
    }
    
    if (!this.producerConnected) {
      await this.connectProducer();
    }
    
    return this.producer;
  }

  // Connect producer
  static async connectProducer() {
    try {
      const producer = await this.getProducer();
      await producer.connect();
      this.producerConnected = true;
      
      logger.info('Kafka producer connected', { 
        clientId: kafkaConfig.clientId,
        brokers: kafkaConfig.brokers.join(', ')
      });
      
      // Set up error handlers
      producer.on('producer.disconnect', () => {
        this.producerConnected = false;
        logger.warn('Kafka producer disconnected');
      });
      
      producer.on('producer.network.request_timeout', (payload) => {
        logger.error('Kafka producer request timeout', payload);
        incrementKafkaProducerError(payload.topic || 'unknown', 'timeout');
      });
      
    } catch (error) {
      logger.error('Kafka producer connection failed', { 
        error: error.message,
        stack: error.stack 
      });
      incrementKafkaProducerError('connection', 'connection_failed');
      throw error;
    }
  }

  // Disconnect producer
  static async disconnectProducer() {
    try {
      if (this.producer && this.producerConnected) {
        await this.producer.disconnect();
        this.producerConnected = false;
        logger.info('Kafka producer disconnected');
      }
    } catch (error) {
      logger.error('Kafka producer disconnect failed', { 
        error: error.message 
      });
    }
  }

  // Send message to Kafka topic with retries
  static async sendMessage(topic, message, key = null, headers = {}) {
    const startTime = Date.now();
    
    try {
      if (!topic || !message) {
        throw new Error('Topic and message are required');
      }

      const producer = await this.getProducer();
      const serializedMessage = JSON.stringify(message);
      
      const record = {
        topic,
        messages: [{
          key: key ? String(key) : null,
          value: serializedMessage,
          headers: {
            ...headers,
            'content-type': 'application/json',
            'timestamp': new Date().toISOString(),
          }
        }],
      };

      await producer.send(record);

      const latency = (Date.now() - startTime) / 1000;
      recordKafkaLatency(topic, latency);

      // Audit log for critical topics
      if (constants.CRITICAL_TOPICS.includes(topic)) {
        try {
          await AuditLog.create({
            userId: message.userId || null,
            action: 'KAFKA_MESSAGE_SENT',
            ipAddress: message.ipAddress || 'system',
            status: 'SUCCESS',
            severity: 'LOW',
            metadata: { 
              topic, 
              messageId: message.id || key,
              latencyMs: Date.now() - startTime
            },
          });
        } catch (auditError) {
          logger.warn('Failed to create audit log for Kafka message', {
            error: auditError.message
          });
        }
      }

      logger.info('Kafka message sent', { 
        topic, 
        key,
        latencyMs: Date.now() - startTime
      });
      
      return true;
    } catch (error) {
      logger.error('Kafka message send failed', { 
        error: error.message,
        stack: error.stack,
        topic,
        key
      });
      
      incrementKafkaProducerError(topic, error.name || 'send_failed');
      throw error;
    }
  }

  // Create consumer
  static async createConsumer(groupId, config = {}) {
    try {
      const consumer = kafka.consumer({
        groupId,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
        maxBytesPerPartition: 1048576, // 1MB
        maxWaitTimeInMs: 100,
        retry: {
          retries: 10,
          initialRetryTime: 300,
        },
        ...config
      });

      await consumer.connect();
      this.consumers.set(groupId, consumer);
      
      logger.info('Kafka consumer connected', { groupId });
      
      // Set up error handlers
      consumer.on('consumer.disconnect', () => {
        logger.warn('Kafka consumer disconnected', { groupId });
        this.consumers.delete(groupId);
      });
      
      consumer.on('consumer.network.request_timeout', (payload) => {
        logger.error('Kafka consumer request timeout', { groupId, ...payload });
      });
      
      return consumer;
    } catch (error) {
      logger.error('Kafka consumer creation failed', { 
        error: error.message,
        groupId 
      });
      throw error;
    }
  }

  // Subscribe to topic and handle messages
  static async subscribeToTopic(groupId, topic, handler, options = {}) {
    try {
      if (!topic || !handler || !groupId) {
        throw new Error('GroupId, topic and handler are required');
      }

      let consumer = this.consumers.get(groupId);
      if (!consumer) {
        consumer = await this.createConsumer(groupId);
      }

      await consumer.subscribe({ 
        topic, 
        fromBeginning: options.fromBeginning || false 
      });

      await consumer.run({
        autoCommit: options.autoCommit !== false,
        autoCommitInterval: options.autoCommitInterval || 5000,
        eachMessage: async ({ topic, partition, message }) => {
          const startTime = Date.now();
          
          try {
            const parsed = JSON.parse(message.value.toString());
            
            // Add message metadata
            parsed._kafka = {
              topic,
              partition,
              offset: message.offset,
              timestamp: message.timestamp,
              key: message.key?.toString(),
              headers: message.headers,
            };
            
            await handler(parsed);
            
            const latency = (Date.now() - startTime) / 1000;
            recordKafkaLatency(`${topic}_processing`, latency);
            
            logger.debug('Kafka message processed', { 
              topic, 
              partition, 
              offset: message.offset,
              processingTimeMs: Date.now() - startTime
            });
          } catch (error) {
            logger.error('Kafka message processing failed', {
              error: error.message,
              stack: error.stack,
              topic,
              partition,
              offset: message.offset,
            });
            
            // Audit log for processing failures
            try {
              await AuditLog.create({
                userId: null,
                action: 'KAFKA_MESSAGE_PROCESSING_FAILED',
                ipAddress: 'system',
                status: 'FAILED',
                severity: 'MEDIUM',
                metadata: { 
                  topic, 
                  partition, 
                  offset: message.offset, 
                  error: error.message 
                },
              });
            } catch (auditError) {
              logger.warn('Failed to create audit log for processing failure', {
                error: auditError.message
              });
            }
            
            // Re-throw if not auto-committing
            if (options.autoCommit === false) {
              throw error;
            }
          }
        },
      });

      logger.info('Subscribed to Kafka topic', { groupId, topic });
    } catch (error) {
      logger.error('Kafka subscription failed', { 
        error: error.message,
        groupId,
        topic 
      });
      throw error;
    }
  }

  // Disconnect consumer
  static async disconnectConsumer(groupId) {
    try {
      const consumer = this.consumers.get(groupId);
      if (consumer) {
        await consumer.disconnect();
        this.consumers.delete(groupId);
        logger.info('Kafka consumer disconnected', { groupId });
      }
    } catch (error) {
      logger.error('Kafka consumer disconnect failed', { 
        error: error.message,
        groupId 
      });
    }
  }

  // Disconnect all consumers
  static async disconnectAllConsumers() {
    const disconnectPromises = [];
    for (const [groupId, consumer] of this.consumers) {
      disconnectPromises.push(this.disconnectConsumer(groupId));
    }
    await Promise.all(disconnectPromises);
  }

  // Send audit event (convenience method)
  static async sendAuditEvent(event) {
    return this.sendMessage(
      constants.KAFKA_TOPICS.AUDIT_EVENTS, 
      event, 
      event.eventId || event.id || null,
      { 'event-type': 'audit' }
    );
  }

  // Send notification event (convenience method)
  static async sendNotificationEvent(event) {
    return this.sendMessage(
      constants.KAFKA_TOPICS.NOTIFICATIONS, 
      event, 
      event.notificationId || null,
      { 'event-type': 'notification' }
    );
  }

  // Send user event (convenience method)
  static async sendUserEvent(event) {
    return this.sendMessage(
      constants.KAFKA_TOPICS.USER_EVENTS, 
      event, 
      event.userId || null,
      { 'event-type': 'user' }
    );
  }

  // Send auth event (convenience method)
  static async sendAuthEvent(event) {
    return this.sendMessage(
      constants.KAFKA_TOPICS.AUTH_EVENTS, 
      event, 
      event.userId || null,
      { 'event-type': 'auth' }
    );
  }

  // Graceful shutdown
  static async shutdown() {
    logger.info('Shutting down Kafka connections...');
    
    await Promise.all([
      this.disconnectProducer(),
      this.disconnectAllConsumers()
    ]);
    
    logger.info('Kafka shutdown complete');
  }
}

// Handle process termination
process.on('SIGTERM', async () => {
  await KafkaUtil.shutdown();
});

process.on('SIGINT', async () => {
  await KafkaUtil.shutdown();
});

export default KafkaUtil;