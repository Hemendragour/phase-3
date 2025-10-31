 
// /**
//  * patternAnalysis.js
//  * Professional-level login pattern analysis for auth-service-phase3-kafka
//  * Detects anomalous login patterns
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../database/redis.js';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';

// const PATTERN_CACHE_PREFIX = 'pattern:';
// const PATTERN_TTL = 86400; // 24 hours

// class PatternAnalysis {
//   static async analyzeLoginPattern(userId, timestamp, ipAddress) {
//     try {
//       const cacheKey = `${PATTERN_CACHE_PREFIX}${userId}`;
//       const loginTimes = JSON.parse(await redis.get(cacheKey) || '[]');

//       loginTimes.push({ timestamp, ipAddress });
//       if (loginTimes.length > 10) loginTimes.shift(); // Keep last 10 logins
//       await redis.setex(cacheKey, PATTERN_TTL, JSON.stringify(loginTimes));

//       // Check for rapid logins (e.g., 3 logins in 5 minutes)
//       const recentLogins = loginTimes.filter(
//         (login) => new Date(timestamp) - new Date(login.timestamp) < 5 * 60 * 1000
//       );
//       if (recentLogins.length >= 3) {
//         await AuditProducer.connect();
//         await AuditProducer.sendAuditEvent({
//           eventId: require('uuid').v4(),
//           userId,
//           action: 'RAPID_LOGIN',
//           ipAddress,
//           status: 'WARNING',
//           severity: 'HIGH',
//           timestamp: new Date().toISOString(),
//           metadata: { loginCount: recentLogins.length },
//         });
//         LoggerUtil.warn('Rapid login pattern detected', { userId, loginCount: recentLogins.length });
//       }

//       LoggerUtil.info('Login pattern analyzed', { userId });
//     } catch (error) {
//       LoggerUtil.error('Pattern analysis failed', { userId, error: error.message });
//       throw error;
//     } finally {
//       await AuditProducer.disconnect().catch((err) =>
//         LoggerUtil.error('Producer disconnect failed', { error: err.message })
//       );
//     }
//   }
// }

// export default PatternAnalysis;
 


/**
 * patternAnalysis.js
 * Professional-level login pattern analysis for auth-service-phase3-kafka
 * Detects anomalous login patterns
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

// Temporary in-memory store (use MongoDB for production)
const loginHistoryMap = new Map(); // userId -> array of { timestamp, ipAddress }

class PatternAnalysis {
  static async analyzeLoginPattern(userId, timestamp, ipAddress) {
    try {
      const now = new Date(timestamp);
      const history = loginHistoryMap.get(userId) || [];

      // Append new login and limit to last 10
      history.push({ timestamp: now.toISOString(), ipAddress });
      if (history.length > 10) history.shift();

      loginHistoryMap.set(userId, history);

      // Detect 3+ logins in 5 minutes
      const recentLogins = history.filter(
        (login) => now - new Date(login.timestamp) < 5 * 60 * 1000
      );

      if (recentLogins.length >= 3) {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId,
          action: 'RAPID_LOGIN',
          ipAddress,
          status: 'WARNING',
          severity: 'HIGH',
          timestamp: new Date().toISOString(),
          metadata: { loginCount: recentLogins.length },
        });

        LoggerUtil.warn('Rapid login pattern detected', {
          userId,
          loginCount: recentLogins.length,
        });
      }

      LoggerUtil.info('Login pattern analyzed', { userId });
    } catch (error) {
      LoggerUtil.error('Pattern analysis failed', {
        userId,
        error: error.message,
      });
      throw error;
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default PatternAnalysis;
