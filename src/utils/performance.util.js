 
/**
 * constants.util.js
 * Professional-level constants utility for auth-service-phase3-kafka
 * Centralizes application constants
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  // Token types
  TOKEN_TYPES: {
    ACCESS: 'access',
    REFRESH: 'refresh',
  },

  // Notification channels
  NOTIFICATION_CHANNELS: ['web', 'mobile', 'email', 'sms'],

  // Notification priorities
  NOTIFICATION_PRIORITIES: ['low', 'normal', 'high', 'urgent'],

  // Notification types
  NOTIFICATION_TYPES: ['info', 'success', 'warning', 'error', 'marketing', 'system'],

  // Audit log severities
  AUDIT_SEVERITIES: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],

  // Rate limit thresholds
  RATE_LIMITS: {
    LOGIN: { max: 5, windowMs: 15 * 60 * 1000 }, // 5 attempts per 15 min
    NOTIFICATION: { max: 10, windowMs: 60 * 1000 }, // 10 notifications per min
    EMAIL: { max: 10, windowMs: 60 * 60 * 1000 }, // 10 emails per hour
    SMS: { max: 5, windowMs: 60 * 60 * 1000 }, // 5 SMS per hour
  },

  // Cache TTLs (seconds)
  CACHE_TTLS: {
    SESSION: 3600,
    TOKEN: 3600,
    USER: 86400,
    NOTIFICATION: 86400,
  },

  // MongoDB sharding
  SHARD_KEYS: {
    USERS: { userId: 'hashed' },
    SESSIONS: { userId: 'hashed' },
    NOTIFICATIONS: { userId: 'hashed' },
    AUDIT_LOGS: { userId: 'hashed' },
  },

  // Kafka topics
  KAFKA_TOPICS: {
    AUDIT: 'audit_events',
    USER: 'user_events',
    NOTIFICATION: 'notification_events',
  },
};
 