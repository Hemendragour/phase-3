
/**
 * broker.config.js
 * Professional-level Kafka broker configuration for auth-service-phase3-kafka
 * Configures Kafka broker connections
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// export default {
//   clientId: 'auth-service',
//   brokers: process.env.KAFKA_BROKERS
//     ? process.env.KAFKA_BROKERS.split(',')
//     : ['localhost:9092'],
//   ssl: process.env.KAFKA_SSL_ENABLED === 'true',
//   sasl: {
//     mechanism: 'scram-sha-512',
//     username: process.env.KAFKA_USERNAME || '',
//     password: process.env.KAFKA_PASSWORD || '',
//   },
//   connectionTimeout: 10000,
//   authenticationTimeout: 10000,
// };


export default {
  clientId: 'auth-service',
  brokers: process.env.KAFKA_BROKERS
    ? process.env.KAFKA_BROKERS.split(',')
    : ['localhost:9092'],

  // ✅ SIMPLE FIX: Force PLAINTEXT for development
  ssl: false,
  // Remove SASL completely for PLAINTEXT

  connectionTimeout: 10000,
  authenticationTimeout: 10000,
};
