 
/**
 * topics.config.js
 * Professional-level Kafka topic configuration for auth-service-phase3-kafka
 * Defines topics and their settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  topics: {
    audit: {
      name: 'audit_events',
      partitions: 10,
      replicationFactor: 3,
      retentionMs: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
    user: {
      name: 'user_events',
      partitions: 10,
      replicationFactor: 3,
      retentionMs: 30 * 24 * 60 * 60 * 1000, // 30 days
    },
    notification: {
      name: 'notification_events',
      partitions: 10,
      replicationFactor: 3,
      retentionMs: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
  },
};
 
