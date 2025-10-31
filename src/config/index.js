 /**
 * index.js
 * Professional-level config aggregator for auth-service-phase3-kafka
 * Exports all configuration modules
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import jwtConfig from './auth/jwt.config.js';
import mfaConfig from './auth/mfa.config.js';
import oauthConfig from './auth/oauth.config.js';
import scopesConfig from './auth/scopes.config.js';
import databaseConfig from './database/database.config.js';
import redisConfig from './database/redis.config.js';
import brokerConfig from './kafka/broker.config.js';
import producerConfig from './kafka/producer.config.js';
import consumerConfig from './kafka/consumer.config.js';
import topicsConfig from './kafka/topics.config.js';
import rateLimitConfig from './security/rateLimit.config.js';
import rateLimitPolicies from './security/rateLimit.policies.js';
import securityConfig from './security/security.config.js';
import emailConfig from './notifications/email.config.js';
import smsConfig from './notifications/sms.config.js';
import notificationConfig from './notifications/notification.config.js';

export {
  jwtConfig,
  mfaConfig,
  oauthConfig,
  scopesConfig,
  databaseConfig,
  redisConfig,
  brokerConfig,
  producerConfig,
  consumerConfig,
  topicsConfig,
  rateLimitConfig,
  rateLimitPolicies,
  securityConfig,
  emailConfig,
  smsConfig,
  notificationConfig,
};
 
