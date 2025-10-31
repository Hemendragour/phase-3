 
// /**
//  * userCache.js
//  * Professional-level user data caching for auth-service-phase3-kafka
//  * Caches user data in Redis with TTL
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../redis.js';
// import LoggerUtil from '../../utils/logger.util.js';

// const USER_CACHE_PREFIX = 'user:';
// const USER_CACHE_TTL = 3600; // 1 hour in seconds

// class UserCache {
//   static async getUser(userId) {
//     try {
//       const data = await redis.get(`${USER_CACHE_PREFIX}${userId}`);
//       if (data) {
//         LoggerUtil.info('User cache hit', { userId });
//         return JSON.parse(data);
//       }
//       LoggerUtil.info('User cache miss', { userId });
//       return null;
//     } catch (error) {
//       LoggerUtil.error('User cache get failed', { userId, error: error.message });
//       throw error;
//     }
//   }

//   static async setUser(userId, userData) {
//     try {
//       await redis.setex(`${USER_CACHE_PREFIX}${userId}`, USER_CACHE_TTL, JSON.stringify(userData));
//       LoggerUtil.info('User cache set', { userId });
//     } catch (error) {
//       LoggerUtil.error('User cache set failed', { userId, error: error.message });
//       throw error;
//     }
//   }

//   static async invalidateUser(userId) {
//     try {
//       await redis.del(`${USER_CACHE_PREFIX}${userId}`);
//       LoggerUtil.info('User cache invalidated', { userId });
//     } catch (error) {
//       LoggerUtil.error('User cache invalidation failed', { userId, error: error.message });
//       throw error;
//     }
//   }
// }

// export default UserCache;
 



/**
 * userCache.js
 * Professional-level user data caching for auth-service-phase3-kafka
 * Caches user data in-memory with TTL
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../../utils/logger.util.js';

const USER_CACHE_PREFIX = 'user:';
const USER_CACHE_TTL = 3600 * 1000; // 1 hour in milliseconds

// In-memory cache using Map
const userCache = new Map();

class UserCache {
  static async getUser(userId) {
    try {
      const key = `${USER_CACHE_PREFIX}${userId}`;
      const cached = userCache.get(key);

      if (cached && cached.expiry > Date.now()) {
        LoggerUtil.info('User cache hit', { userId });
        return cached.data;
      }

      if (cached && cached.expiry <= Date.now()) {
        // Remove expired user data
        userCache.delete(key);
      }

      LoggerUtil.info('User cache miss', { userId });
      return null;
    } catch (error) {
      LoggerUtil.error('User cache get failed', { userId, error: error.message });
      throw error;
    }
  }

  static async setUser(userId, userData) {
    try {
      const key = `${USER_CACHE_PREFIX}${userId}`;
      userCache.set(key, {
        data: userData,
        expiry: Date.now() + USER_CACHE_TTL,
      });
      LoggerUtil.info('User cache set', { userId });
    } catch (error) {
      LoggerUtil.error('User cache set failed', { userId, error: error.message });
      throw error;
    }
  }

  static async invalidateUser(userId) {
    try {
      const key = `${USER_CACHE_PREFIX}${userId}`;
      userCache.delete(key);
      LoggerUtil.info('User cache invalidated', { userId });
    } catch (error) {
      LoggerUtil.error('User cache invalidation failed', { userId, error: error.message });
      throw error;
    }
  }
}

export default UserCache;