
// /**
//  * fraudDetection.js
//  * Professional-level fraud detection for auth-service-phase3-kafka
//  * Detects suspicious activities using Kafka streams and Redis
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../database/redis.js';
// import LoggerUtil from '../utils/logger.util.js';
// import AuthProducer from '../kafka/producers/auth.producer.js';
// import FraudDetectionStream from '../kafka/streams/fraud-detection.stream.js';
// import { EVENT_TYPES } from '../events/types/events.types.js';

// const FRAUD_CACHE_PREFIX = 'fraud:';
// const FRAUD_TTL = 86400; // 24 hours

// class FraudDetection {
//   static async initialize() {
//     try {
//       await FraudDetectionStream.start();
//       LoggerUtil.info('Fraud detection stream initialized');
//     } catch (error) {
//       LoggerUtil.error('Fraud detection initialization failed', { error: error.message });
//       throw error;
//     }
//   }

//   static async flagSuspiciousActivity(userId, ipAddress, metadata = {}) {
//     try {
//       const cacheKey = `${FRAUD_CACHE_PREFIX}${userId}`;
//       const attempts = await redis.incr(cacheKey);
//       await redis.expire(cacheKey, FRAUD_TTL);

//       if (attempts >= 5) {
//         await AuthProducer.connect();
//         await AuthProducer.sendAuthEvent({
//           userId,
//           action: EVENT_TYPES.AUTH.LOGIN_FAILED,
//           ipAddress,
//           timestamp: new Date().toISOString(),
//           metadata: { ...metadata, fraudFlag: true },
//         });
//         LoggerUtil.warn('Suspicious activity flagged', { userId, attempts });
//       }

//       LoggerUtil.info('Fraud detection processed', { userId, attempts });
//     } catch (error) {
//       LoggerUtil.error('Fraud detection failed', { userId, error: error.message });
//       throw error;
//     } finally {
//       await AuthProducer.disconnect().catch((err) =>
//         LoggerUtil.error('Producer disconnect failed', { error: err.message })
//       );
//     }
//   }
// }

// export default FraudDetection;




/**
 * fraudDetection.js
 * Professional-level fraud detection for auth-service-phase3-kafka
 * Detects suspicious activities using Kafka streams
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import AuthProducer from '../kafka/producers/auth.producer.js';
import FraudDetectionStream from '../kafka/streams/fraud-detection.stream.js';
import { EVENT_TYPES } from '../events/types/events.types.js';

class FraudDetection {
  static async initialize() {
    try {
      await FraudDetectionStream.start();
      LoggerUtil.info('Fraud detection stream initialized');
    } catch (error) {
      LoggerUtil.error('Fraud detection initialization failed', { error: error.message });
      throw error;
    }
  }

  static async flagSuspiciousActivity(userId, ipAddress, metadata = {}) {
    try {
      // Without Redis, we assume a single suspicious event is enough to log
      await AuthProducer.connect();
      await AuthProducer.sendAuthEvent({
        userId,
        action: EVENT_TYPES.AUTH.LOGIN_FAILED,
        ipAddress,
        timestamp: new Date().toISOString(),
        metadata: { ...metadata, fraudFlag: true },
      });

      LoggerUtil.warn('Suspicious activity flagged (no rate limit)', { userId, ipAddress });
    } catch (error) {
      LoggerUtil.error('Fraud detection failed', { userId, error: error.message });
      throw error;
    } finally {
      await AuthProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default FraudDetection;
