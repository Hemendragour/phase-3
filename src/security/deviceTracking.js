 
// /**
//  * deviceTracking.js
//  * Professional-level device fingerprinting for auth-service-phase3-kafka
//  * Tracks user devices for security
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../database/redis.js';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';
// import CryptoUtil from '../utils/crypto.util.js';

// const DEVICE_CACHE_PREFIX = 'device:';
// const DEVICE_TTL = 2592000; // 30 days

// class DeviceTracking {
//   static async trackDevice(userId, userAgent, ipAddress) {
//     try {
//       const deviceHash = CryptoUtil.hash(`${userAgent}${ipAddress}`);
//       const cacheKey = `${DEVICE_CACHE_PREFIX}${userId}:${deviceHash}`;
//       const knownDevice = await redis.get(cacheKey);

//       if (!knownDevice) {
//         await redis.setex(cacheKey, DEVICE_TTL, JSON.stringify({ userAgent, ipAddress }));
//         await AuditProducer.connect();
//         await AuditProducer.sendAuditEvent({
//           eventId: require('uuid').v4(),
//           userId,
//           action: 'NEW_DEVICE',
//           ipAddress,
//           status: 'WARNING',
//           severity: 'MEDIUM',
//           timestamp: new Date().toISOString(),
//           metadata: { userAgent },
//         });
//         LoggerUtil.warn('New device detected', { userId, deviceHash });
//       } else {
//         LoggerUtil.info('Known device accessed', { userId, deviceHash });
//       }
//     } catch (error) {
//       LoggerUtil.error('Device tracking failed', { userId, error: error.message });
//       throw error;
//     } finally {
//       await AuditProducer.disconnect().catch((err) =>
//         LoggerUtil.error('Producer disconnect failed', { error: err.message })
//       );
//     }
//   }
// }

// export default DeviceTracking;
 


/**
 * deviceTracking.js
 * Professional-level device fingerprinting for auth-service-phase3-kafka
 * Tracks user devices for security
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import CryptoUtil from '../utils/crypto.util.js';

class DeviceTracking {
  static async trackDevice(userId, userAgent, ipAddress) {
    try {
      const deviceHash = CryptoUtil.hash(`${userAgent}${ipAddress}`);

      // Optional enhancement: Use MongoDB or other persistent store to track known devices

      // Always log the event for visibility
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: require('uuid').v4(),
        userId,
        action: 'DEVICE_ACCESS',
        ipAddress,
        status: 'INFO',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: { userAgent, fingerprint: deviceHash },
      });

      LoggerUtil.info('Device access logged', { userId, deviceHash });

    } catch (error) {
      LoggerUtil.error('Device tracking failed', { userId, error: error.message });
      throw error;
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default DeviceTracking;
