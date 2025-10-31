
// /**
//  * queryCache.js
//  * Professional-level query caching for auth-service-phase3-kafka
//  * Caches MongoDB query results in Redis with TTL
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { redis } from '../redis.js';
// import LoggerUtil from '../../utils/logger.util.js';
// import CryptoUtil from '../../utils/crypto.util.js';

// const QUERY_CACHE_PREFIX = 'query:';
// const QUERY_CACHE_TTL = 300; // 5 minutes in seconds

// class QueryCache {
//   static async getQuery(query) {
//     try {
//       const queryHash = CryptoUtil.hash(JSON.stringify(query));
//       const data = await redis.get(`${QUERY_CACHE_PREFIX}${queryHash}`);
//       if (data) {
//         LoggerUtil.info('Query cache hit', { queryHash });
//         return JSON.parse(data);
//       }
//       LoggerUtil.info('Query cache miss', { queryHash });
//       return null;
//     } catch (error) {
//       LoggerUtil.error('Query cache get failed', { error: error.message });
//       throw error;
//     }
//   }

//   static async setQuery(query, result) {
//     try {
//       const queryHash = CryptoUtil.hash(JSON.stringify(query));
//       await redis.setex(`${QUERY_CACHE_PREFIX}${queryHash}`, QUERY_CACHE_TTL, JSON.stringify(result));
//       LoggerUtil.info('Query cache set', { queryHash });
//     } catch (error) {
//       LoggerUtil.error('Query cache set failed', { error: error.message });
//       throw error;
//     }
//   }

//   static async invalidateQuery(query) {
//     try {
//       const queryHash = CryptoUtil.hash(JSON.stringify(query));
//       await redis.del(`${QUERY_CACHE_PREFIX}${queryHash}`);
//       LoggerUtil.info('Query cache invalidated', { queryHash });
//     } catch (error) {
//       LoggerUtil.error('Query cache invalidation failed', { error: error.message });
//       throw error;
//     }
//   }
// }

// export default QueryCache;




/**
 * queryCache.js
 * Professional-level query caching for auth-service-phase3-kafka
 * Caches MongoDB query results in memory with TTL
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../../utils/logger.util.js';
import CryptoUtil from '../../utils/crypto.util.js';

const QUERY_CACHE_PREFIX = 'auth-service-phase3:query:';
const QUERY_CACHE_TTL = process.env.QUERY_CACHE_TTL || 300; // 5 minutes in seconds

class QueryCache {
  // In-memory cache using Map
  static #cache = new Map();

  static async getQuery(query) {
    try {
      const queryHash = CryptoUtil.hash(JSON.stringify(query));
      if (!/^[a-f0-9]{64}$/.test(queryHash)) {
        throw new Error('Invalid query hash format');
      }
      const cacheKey = `${QUERY_CACHE_PREFIX}${queryHash}`;
      const cached = QueryCache.#cache.get(cacheKey);

      if (cached && cached.expiry > Date.now()) {
        LoggerUtil.info('Query cache hit', { queryHash });
        return cached.data;
      }

      // Remove expired entry
      if (cached) {
        QueryCache.#cache.delete(cacheKey);
      }

      LoggerUtil.info('Query cache miss', { queryHash });
      return null;
    } catch (error) {
      LoggerUtil.error('Query cache get failed, falling back to DB', { error: error.message });
      return null; // Fail gracefully
    }
  }

  static async setQuery(query, result) {
    try {
      if (!result || typeof result !== 'object') {
        throw new Error('Invalid query result for caching');
      }
      const queryHash = CryptoUtil.hash(JSON.stringify(query));
      if (!/^[a-f0-9]{64}$/.test(queryHash)) {
        throw new Error('Invalid query hash format');
      }
      const cacheKey = `${QUERY_CACHE_PREFIX}${queryHash}`;
      const encryptedResult = CryptoUtil.encrypt(JSON.stringify(result));
      QueryCache.#cache.set(cacheKey, {
        data: JSON.parse(CryptoUtil.decrypt(encryptedResult)), // Store decrypted for simplicity
        expiry: Date.now() + QUERY_CACHE_TTL * 1000, // Convert TTL to milliseconds
      });
      LoggerUtil.info('Query cache set', { queryHash });
    } catch (error) {
      LoggerUtil.error('Query cache set failed', { error: error.message });
      throw error;
    }
  }

  static async invalidateQuery(query) {
    try {
      const queryHash = CryptoUtil.hash(JSON.stringify(query));
      if (!/^[a-f0-9]{64}$/.test(queryHash)) {
        throw new Error('Invalid query hash format');
      }
      const cacheKey = `${QUERY_CACHE_PREFIX}${queryHash}`;
      QueryCache.#cache.delete(cacheKey);
      LoggerUtil.info('Query cache invalidated', { queryHash });
    } catch (error) {
      LoggerUtil.error('Query cache invalidation failed', { error: error.message });
      throw error;
    }
  }

  // Optional: Clear all cache entries
  static async invalidateAllQueries() {
    try {
      QueryCache.#cache.clear();
      LoggerUtil.info('All query caches invalidated');
    } catch (error) {
      LoggerUtil.error('All query cache invalidation failed', { error: error.message });
      throw error;
    }
  }
}

export default QueryCache;