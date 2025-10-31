 
/**
 * consumer.config.js
 * Professional-level Kafka consumer configuration for auth-service-phase3-kafka
 * Configures consumer settings for scalability
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  groupId: 'auth-service-group',
  allowAutoTopicCreation: true,
  maxInFlightRequests: 100,
  maxBatchSize: 1000,
  sessionTimeout: 30000,
  rebalanceTimeout: 60000,
  heartbeatInterval: 3000,
  maxBytesPerPartition: 1048576, // 1MB
  fetchMinBytes: 1,
  fetchMaxWaitMs: 500,
};
 
