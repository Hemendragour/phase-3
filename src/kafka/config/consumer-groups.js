 
/**
 * consumer-groups.js
 * Professional-level Kafka consumer group configurations for auth-service-phase3-kafka
 * Defines group settings for consumers
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  emailConsumer: {
    groupId: 'email-consumer-group',
    maxBytesPerPartition: 1048576, // 1MB
    sessionTimeout: 30000,
    rebalanceTimeout: 60000,
  },
  smsConsumer: {
    groupId: 'sms-consumer-group',
    maxBytesPerPartition: 1048576,
    sessionTimeout: 30000,
    rebalanceTimeout: 60000,
  },
  auditConsumer: {
    groupId: 'audit-consumer-group',
    maxBytesPerPartition: 2097152, // 2MB
    sessionTimeout: 30000,
    rebalanceTimeout: 60000,
  },
  analyticsConsumer: {
    groupId: 'analytics-consumer-group',
    maxBytesPerPartition: 2097152,
    sessionTimeout: 30000,
    rebalanceTimeout: 60000,
  },
};
 
