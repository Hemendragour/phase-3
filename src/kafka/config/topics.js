 
/**
 * topics.js
 * Professional-level Kafka topic definitions for auth-service-phase3-kafka
 * Defines topics with partitions and replication
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  authEvents: {
    topic: 'auth.events',
    partitions: 10,
    replicationFactor: 3,
  },
  userEvents: {
    topic: 'user.events',
    partitions: 10,
    replicationFactor: 3,
  },
  auditEvents: {
    topic: 'audit.events',
    partitions: 20,
    replicationFactor: 3,
  },
  notificationEvents: {
    topic: 'notification.events',
    partitions: 15,
    replicationFactor: 3,
  },
  analyticsEvents: {
    topic: 'analytics.events',
    partitions: 20,
    replicationFactor: 3,
  },
  fraudDetection: {
    topic: 'fraud.detection',
    partitions: 10,
    replicationFactor: 3,
  },
  sessionAnalysis: {
    topic: 'session.analysis',
    partitions: 10,
    replicationFactor: 3,
  },
  userActivity: {
    topic: 'user.activity',
    partitions: 15,
    replicationFactor: 3,
  },
};
 
