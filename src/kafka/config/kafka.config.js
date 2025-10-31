 
/**
 * kafka.config.js
 * Professional-level Kafka broker configuration for auth-service-phase3-kafka
 * Defines broker settings, authentication, and SSL
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// export default {
//   clientId: process.env.KAFKA_CLIENT_ID || 'auth-service',
//   brokers: process.env.KAFKA_BROKERS
//     ? process.env.KAFKA_BROKERS.split(',')
//     : ['kafka1:9092', 'kafka2:9092', 'kafka3:9092'],
//   sasl: {
//     mechanism: process.env.KAFKA_SASL_MECHANISM || 'scram-sha-512',
//     username: process.env.KAFKA_USERNAME,
//     password: process.env.KAFKA_PASSWORD,
//   },
//   ssl: {
//     rejectUnauthorized: process.env.NODE_ENV === 'production',
//     ca: process.env.KAFKA_SSL_CA ? [process.env.KAFKA_SSL_CA] : undefined,
//     key: process.env.KAFKA_SSL_KEY,
//     cert: process.env.KAFKA_SSL_CERT,
//   },
//   connectionTimeout: 10000,
//   authenticationTimeout: 10000,
//   retry: {
//     initialRetryTime: 100,
//     retries: 5,
//   },
//   logLevel: process.env.NODE_ENV === 'production' ? 'ERROR' : 'INFO',
// };
 


// export default {
//   clientId: process.env.KAFKA_CLIENT_ID || 'auth-service',
//   brokers: process.env.KAFKA_BROKERS
//     ? process.env.KAFKA_BROKERS.split(',')
//     : ['kafka1:9092', 'kafka2:9092', 'kafka3:9092'],
  
//   // ✅ Only add SASL if username/password exist
//   ...(process.env.KAFKA_USERNAME && process.env.KAFKA_PASSWORD && {
//     sasl: {
//       mechanism: process.env.KAFKA_SASL_MECHANISM || 'scram-sha-512',
//       username: process.env.KAFKA_USERNAME,
//       password: process.env.KAFKA_PASSWORD,
//     },
//   }),
  
//   // ✅ Only add SSL if certificates exist
//   ...(process.env.KAFKA_SSL_CA && {
//     ssl: {
//       rejectUnauthorized: process.env.NODE_ENV === 'production',
//       ca: [process.env.KAFKA_SSL_CA],
//       key: process.env.KAFKA_SSL_KEY,
//       cert: process.env.KAFKA_SSL_CERT,
//     },
//   }),
  
//   connectionTimeout: 10000,
//   authenticationTimeout: 10000,
//   retry: {
//     initialRetryTime: 100,
//     retries: 5,
//   },
//   logLevel: process.env.NODE_ENV === 'production' ? 'ERROR' : 'INFO',
// };


export default {
  clientId: process.env.KAFKA_CLIENT_ID || 'auth-service',
  
  // ✅ Enhanced broker configuration with validation
  brokers: (() => {
    if (process.env.KAFKA_BROKERS) {
      const brokers = process.env.KAFKA_BROKERS.split(',').map(b => b.trim());
      console.log('📡 Using KAFKA_BROKERS from env:', brokers);
      return brokers;
    }
    
    const defaultBrokers = ['localhost:19092', 'localhost:19093', 'localhost:19094'];
    console.log('📡 Using default brokers:', defaultBrokers);
    return defaultBrokers;
  })(),
  
  // ✅ Enhanced SASL configuration
  ...(process.env.KAFKA_USERNAME && process.env.KAFKA_PASSWORD && {
    sasl: {
      mechanism: process.env.KAFKA_SASL_MECHANISM || 'scram-sha-512',
      username: process.env.KAFKA_USERNAME,
      password: process.env.KAFKA_PASSWORD,
    },
  }),
  
  // ✅ Enhanced SSL configuration
  ...(process.env.KAFKA_SSL_CA && {
    ssl: {
      rejectUnauthorized: process.env.NODE_ENV === 'production',
      ca: [process.env.KAFKA_SSL_CA],
      ...(process.env.KAFKA_SSL_KEY && { key: process.env.KAFKA_SSL_KEY }),
      ...(process.env.KAFKA_SSL_CERT && { cert: process.env.KAFKA_SSL_CERT }),
    },
  }),
  
  // ✅ Optimized timeouts and retry logic
  connectionTimeout: parseInt(process.env.KAFKA_CONNECTION_TIMEOUT) || 10000,
  authenticationTimeout: parseInt(process.env.KAFKA_AUTH_TIMEOUT) || 10000,
  requestTimeout: parseInt(process.env.KAFKA_REQUEST_TIMEOUT) || 30000,
  
  retry: {
    initialRetryTime: 100,
    retries: parseInt(process.env.KAFKA_RETRIES) || 5,
    factor: 0.2, // Exponential backoff factor
    multiplier: 2,
    maxRetryTime: 30000,
  },
  
  // ✅ Enhanced logging
  logLevel: (() => {
    if (process.env.KAFKA_LOG_LEVEL) return process.env.KAFKA_LOG_LEVEL;
    return process.env.NODE_ENV === 'production' ? 'ERROR' : 'INFO';
  })(),
  
  // ✅ Additional performance optimizations
  ...(process.env.NODE_ENV === 'production' && {
    maxInFlightRequests: 1, // Ensure message ordering
    idempotent: true, // Prevent duplicate messages
  }),
};
