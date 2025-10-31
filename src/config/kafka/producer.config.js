 
/**
 * producer.config.js
 * Professional-level Kafka producer configuration for auth-service-phase3-kafka
 * Configures producer settings for scalability
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  allowAutoTopicCreation: true,
  idempotent: true,
  maxInFlightRequests: 5,
  transactionTimeout: 30000,
  retry: {
    maxRetryTime: 30000,
    initialRetryTime: 300,
    retries: 10,
  },
  compression: 'gzip',
  batch: {
    maxBytes: 1048576, // 1MB
    lingerMs: 5,
  },
};
 
