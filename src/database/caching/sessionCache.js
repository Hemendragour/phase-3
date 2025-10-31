
// /**
//  * sessionCache.js
//  * Professional-level session data caching for auth-service-phase3-kafka
//  * Caches session data in Redis with TTL
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../redis.js';
// import LoggerUtil from '../../utils/logger.util.js';

// const SESSION_CACHE_PREFIX = 'session:';
// const SESSION_CACHE_TTL = 86400; // 24 hours in seconds

// class SessionCache {
//   static async getSession(sessionId) {
//     try {
//       const data = await redis.get(`${SESSION_CACHE_PREFIX}${sessionId}`);
//       if (data) {
//         LoggerUtil.info('Session cache hit', { sessionId });
//         return JSON.parse(data);
//       }
//       LoggerUtil.info('Session cache miss', { sessionId });
//       return null;
//     } catch (error) {
//       LoggerUtil.error('Session cache get failed', { sessionId, error: error.message });
//       throw error;
//     }
//   }

//   static async setSession(sessionId, sessionData) {
//     try {
//       await redis.setex(`${SESSION_CACHE_PREFIX}${sessionId}`, SESSION_CACHE_TTL, JSON.stringify(sessionData));
//       LoggerUtil.info('Session cache set', { sessionId });
//     } catch (error) {
//       LoggerUtil.error('Session cache set failed', { sessionId, error: error.message });
//       throw error;
//     }
//   }

//   static async invalidateSession(sessionId) {
//     try {
//       await redis.del(`${SESSION_CACHE_PREFIX}${sessionId}`);
//       LoggerUtil.info('Session cache invalidated', { sessionId });
//     } catch (error) {
//       LoggerUtil.error('Session cache invalidation failed', { sessionId, error: error.message });
//       throw error;
//     }
//   }
// }

// export default SessionCache;



/**
 * sessionCache.js
 * Professional-level session data caching for auth-service-phase3-kafka
 * Caches session data in-memory with TTL
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../../utils/logger.util.js';

const SESSION_CACHE_PREFIX = 'session:';
const SESSION_CACHE_TTL = 86400 * 1000; // 24 hours in milliseconds

// In-memory cache using Map
const sessionCache = new Map();

class SessionCache {
  static async getSession(sessionId) {
    try {
      const key = `${SESSION_CACHE_PREFIX}${sessionId}`;
      const cached = sessionCache.get(key);

      if (cached && cached.expiry > Date.now()) {
        LoggerUtil.info('Session cache hit', { sessionId });
        return cached.data;
      }

      if (cached && cached.expiry <= Date.now()) {
        // Remove expired session
        sessionCache.delete(key);
      }

      LoggerUtil.info('Session cache miss', { sessionId });
      return null;
    } catch (error) {
      LoggerUtil.error('Session cache get failed', { sessionId, error: error.message });
      throw error;
    }
  }

  static async setSession(sessionId, sessionData) {
    try {
      const key = `${SESSION_CACHE_PREFIX}${sessionId}`;
      sessionCache.set(key, {
        data: sessionData,
        expiry: Date.now() + SESSION_CACHE_TTL,
      });
      LoggerUtil.info('Session cache set', { sessionId });
    } catch (error) {
      LoggerUtil.error('Session cache set failed', { sessionId, error: error.message });
      throw error;
    }
  }

  static async invalidateSession(sessionId) {
    try {
      const key = `${SESSION_CACHE_PREFIX}${sessionId}`;
      sessionCache.delete(key);
      LoggerUtil.info('Session cache invalidated', { sessionId });
    } catch (error) {
      LoggerUtil.error('Session cache invalidation failed', { sessionId, error: error.message });
      throw error;
    }
  }
}

export default SessionCache;