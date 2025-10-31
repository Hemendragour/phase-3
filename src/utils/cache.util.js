
/**
 * cache.util.js
 * Professional-level cache utility for auth-service-phase3-kafka
 * Provides Redis-based caching with TTL and error handling
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import logger from './logger.util.js';
// import { AuditLog } from '../models/index.js';

// // Redis client
// const redisClient = new Redis(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     maxRetriesPerRequest: 10,
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
//       if (times > 10) {
//         logger.error('Redis retry time exhausted');
//         return null;
//       }
//       return delay;
//     },
//   },
// });

// class CacheUtil {
//   // Set cache with TTL (seconds)
//   static async set(key, value, ttl = 3600) {
//     try {
//       if (!key || value === undefined) throw new Error('Key and value are required');
//       const serialized = JSON.stringify(value);
//       await redisClient.setex(key, ttl, serialized);
//       return true;
//     } catch (error) {
//       logger.error('Cache set failed', { error: error.message, key });
//       return false;
//     }
//   }

//   // Get cache value
//   static async get(key) {
//     try {
//       if (!key) throw new Error('Key is required');
//       const data = await redisClient.get(key);
//       return data ? JSON.parse(data) : null;
//     } catch (error) {
//       logger.error('Cache get failed', { error: error.message, key });
//       return null;
//     }
//   }

//   // Delete cache key
//   static async del(key) {
//     try {
//       if (!key) throw new Error('Key is required');
//       await redisClient.del(key);
//       return true;
//     } catch (error) {
//       logger.error('Cache delete failed', { error: error.message, key });
//       return false;
//     }
//   }

//   // Increment cache counter (e.g., for rate limiting)
//   static async incr(key, ttl = 60) {
//     try {
//       if (!key) throw new Error('Key is required');
//       const count = await redisClient.incr(key);
//       if (count === 1) await redisClient.expire(key, ttl);
//       return count;
//     } catch (error) {
//       logger.error('Cache increment failed', { error: error.message, key });
//       return 0;
//     }
//   }

//   // Clear cache by pattern (e.g., user-specific keys)
//   static async clearByPattern(pattern) {
//     try {
//       if (!pattern) throw new Error('Pattern is required');
//       const keys = await redisClient.keys(pattern);
//       if (keys.length > 0) {
//         await redisClient.del(keys);
//       }
//       await AuditLog.logAction({
//         userId: null,
//         action: 'CACHE_CLEARED',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { pattern, keyCount: keys.length },
//       });
//       return keys.length;
//     } catch (error) {
//       logger.error('Cache clear by pattern failed', { error: error.message, pattern });
//       return 0;
//     }
//   }
// }

// export default CacheUtil;



// import Redis from 'ioredis';
// import { createRedisClient } from '../config/database/redis.config.js';
// import logger from './logger.util.js';
// import { AuditLog } from '../models/index.js';

// // ✅ Enhanced Redis client with cluster support
// let redisClient = null;
// let isConnected = false;

// // Initialize Redis client
// async function initializeRedisClient() {
//   try {
//     if (!redisClient) {
//       logger.info('🔗 Initializing Redis client for 1M users...');
//       redisClient = createRedisClient();

//       // Enhanced event handlers for monitoring
//       redisClient.on('connect', () => {
//         logger.info('✅ Redis client connected');
//         isConnected = true;
//       });

//       redisClient.on('ready', () => {
//         logger.info('🎯 Redis client ready for operations');
//         isConnected = true;
//       });

//       redisClient.on('error', (error) => {
//         logger.error('❌ Redis client error', { error: error.message });
//         isConnected = false;
//       });

//       redisClient.on('close', () => {
//         logger.warn('🔌 Redis connection closed');
//         isConnected = false;
//       });

//       redisClient.on('reconnecting', () => {
//         logger.info('🔄 Redis reconnecting...');
//         isConnected = false;
//       });

//       redisClient.on('end', () => {
//         logger.warn('🔚 Redis connection ended');
//         isConnected = false;
//       });

//       // Cluster-specific events
//       if (redisClient.constructor.name === 'Cluster') {
//         redisClient.on('node error', (error, node) => {
//           logger.error('❌ Redis node error', { 
//             error: error.message, 
//             node: `${node.options.host}:${node.options.port}` 
//           });
//         });
//       }

//       // Wait for connection to be ready
//       await redisClient.ready;
//       logger.info('🚀 Redis client initialized successfully');
//     }

//     return redisClient;
//   } catch (error) {
//     logger.error('❌ Failed to initialize Redis client', { error: error.message });
//     throw error;
//   }
// }

// // Get Redis client instance
// function getRedisClient() {
//   if (!redisClient) {
//     throw new Error('Redis client not initialized. Call initializeRedisClient() first.');
//   }
//   return redisClient;
// }

// class CacheUtil {
//   // ✅ Initialize cache utility
//   static async init() {
//     try {
//       await initializeRedisClient();
//       logger.info('✅ CacheUtil initialized for 1M users');
//     } catch (error) {
//       logger.error('❌ CacheUtil initialization failed', { error: error.message });
//       throw error;
//     }
//   }

//   // ✅ Check if Redis is connected
//   static isConnected() {
//     return isConnected && redisClient !== null;
//   }

//   // ✅ Enhanced set method with error handling
//   static async set(key, value, ttl = 3600) {
//     try {
//       // Validation
//       if (!key || value === undefined) {
//         throw new Error('Key and value are required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected, attempting to reconnect...');
//         await initializeRedisClient();
//       }

//       const client = getRedisClient();
//       const serialized = JSON.stringify(value);

//       // Set with TTL
//       await client.setex(key, ttl, serialized);

//       logger.debug('✅ Cache set successful', { 
//         key: key.substring(0, 50), // Truncate long keys in logs
//         ttl,
//         size: serialized.length 
//       });

//       return true;
//     } catch (error) {
//       logger.error('❌ Cache set failed', { 
//         error: error.message, 
//         key: key?.substring(0, 50),
//         ttl 
//       });
//       return false;
//     }
//   }

//   // ✅ Enhanced get method with performance tracking
//   static async get(key) {
//     const startTime = Date.now();

//     try {
//       if (!key) {
//         throw new Error('Key is required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected for get operation');
//         return null;
//       }

//       const client = getRedisClient();
//       const data = await client.get(key);

//       const latency = Date.now() - startTime;

//       if (data) {
//         const parsed = JSON.parse(data);
//         logger.debug('✅ Cache hit', { 
//           key: key.substring(0, 50), 
//           latency: `${latency}ms`,
//           size: data.length 
//         });
//         return parsed;
//       } else {
//         logger.debug('❌ Cache miss', { 
//           key: key.substring(0, 50), 
//           latency: `${latency}ms` 
//         });
//         return null;
//       }
//     } catch (error) {
//       const latency = Date.now() - startTime;
//       logger.error('❌ Cache get failed', { 
//         error: error.message, 
//         key: key?.substring(0, 50),
//         latency: `${latency}ms`
//       });
//       return null;
//     }
//   }

//   // ✅ Enhanced delete method
//   static async del(key) {
//     try {
//       if (!key) {
//         throw new Error('Key is required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected for delete operation');
//         return false;
//       }

//       const client = getRedisClient();
//       const result = await client.del(key);

//       logger.debug('✅ Cache delete', { 
//         key: key.substring(0, 50), 
//         deleted: result > 0 
//       });

//       return result > 0;
//     } catch (error) {
//       logger.error('❌ Cache delete failed', { 
//         error: error.message, 
//         key: key?.substring(0, 50) 
//       });
//       return false;
//     }
//   }

//   // ✅ Enhanced increment with atomic operations
//   static async incr(key, ttl = 60) {
//     try {
//       if (!key) {
//         throw new Error('Key is required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected for increment operation');
//         return 0;
//       }

//       const client = getRedisClient();

//       // Use pipeline for atomic operations
//       const pipeline = client.pipeline();
//       pipeline.incr(key);
//       pipeline.expire(key, ttl);

//       const results = await pipeline.exec();
//       const count = results[0][1]; // First command result

//       logger.debug('✅ Cache increment', { 
//         key: key.substring(0, 50), 
//         count, 
//         ttl 
//       });

//       return count;
//     } catch (error) {
//       logger.error('❌ Cache increment failed', { 
//         error: error.message, 
//         key: key?.substring(0, 50) 
//       });
//       return 0;
//     }
//   }

//   // ✅ Enhanced pattern clearing with batch operations
//   static async clearByPattern(pattern) {
//     try {
//       if (!pattern) {
//         throw new Error('Pattern is required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected for pattern clear operation');
//         return 0;
//       }

//       const client = getRedisClient();
//       let keys = [];

//       // Handle cluster vs single instance differently
//       if (client.constructor.name === 'Cluster') {
//         // For cluster, we need to scan all nodes
//         const nodes = client.nodes();
//         for (const node of nodes) {
//           if (node.options.readOnly === false) { // Only scan master nodes
//             const nodeKeys = await this._scanKeys(node, pattern);
//             keys = keys.concat(nodeKeys);
//           }
//         }
//       } else {
//         // For single instance
//         keys = await this._scanKeys(client, pattern);
//       }

//       // Delete keys in batches for better performance
//       if (keys.length > 0) {
//         const batchSize = 100; // Process 100 keys at a time
//         let deletedCount = 0;

//         for (let i = 0; i < keys.length; i += batchSize) {
//           const batch = keys.slice(i, i + batchSize);
//           const result = await client.del(...batch);
//           deletedCount += result;
//         }

//         // Audit log for cache clearing
//         try {
//           await AuditLog.logAction({
//             userId: null,
//             action: 'CACHE_CLEARED',
//             status: 'SUCCESS',
//             severity: 'LOW',
//             metadata: { 
//               pattern, 
//               keyCount: deletedCount,
//               timestamp: new Date().toISOString()
//             },
//           });
//         } catch (auditError) {
//           logger.warn('Audit log failed for cache clear', { error: auditError.message });
//         }

//         logger.info('✅ Cache cleared by pattern', { 
//           pattern, 
//           deletedCount 
//         });

//         return deletedCount;
//       }

//       logger.debug('No keys found for pattern', { pattern });
//       return 0;
//     } catch (error) {
//       logger.error('❌ Cache clear by pattern failed', { 
//         error: error.message, 
//         pattern 
//       });
//       return 0;
//     }
//   }

//   // ✅ Helper method to scan keys efficiently
//   static async _scanKeys(client, pattern) {
//     const keys = [];
//     let cursor = '0';

//     do {
//       const result = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
//       cursor = result[0];
//       keys.push(...result[1]);
//     } while (cursor !== '0');

//     return keys;
//   }

//   // ✅ Multi-get operation for better performance
//   static async mget(keys) {
//     try {
//       if (!Array.isArray(keys) || keys.length === 0) {
//         throw new Error('Keys array is required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected for mget operation');
//         return {};
//       }

//       const client = getRedisClient();
//       const values = await client.mget(...keys);

//       const results = {};
//       keys.forEach((key, index) => {
//         if (values[index]) {
//           try {
//             results[key] = JSON.parse(values[index]);
//           } catch (parseError) {
//             logger.warn('Failed to parse cached value', { key, error: parseError.message });
//           }
//         }
//       });

//       logger.debug('✅ Multi-get completed', { 
//         requested: keys.length, 
//         found: Object.keys(results).length 
//       });

//       return results;
//     } catch (error) {
//       logger.error('❌ Multi-get failed', { error: error.message });
//       return {};
//     }
//   }

//   // ✅ Multi-set operation for better performance
//   static async mset(keyValuePairs, ttl = 3600) {
//     try {
//       if (!keyValuePairs || typeof keyValuePairs !== 'object') {
//         throw new Error('Key-value pairs object is required');
//       }

//       if (!this.isConnected()) {
//         logger.warn('Redis not connected for mset operation');
//         return false;
//       }

//       const client = getRedisClient();
//       const pipeline = client.pipeline();

//       Object.entries(keyValuePairs).forEach(([key, value]) => {
//         const serialized = JSON.stringify(value);
//         pipeline.setex(key, ttl, serialized);
//       });

//       await pipeline.exec();

//       logger.debug('✅ Multi-set completed', { 
//         count: Object.keys(keyValuePairs).length, 
//         ttl 
//       });

//       return true;
//     } catch (error) {
//       logger.error('❌ Multi-set failed', { error: error.message });
//       return false;
//     }
//   }

//   // ✅ Check if key exists
//   static async exists(key) {
//     try {
//       if (!key) {
//         throw new Error('Key is required');
//       }

//       if (!this.isConnected()) {
//         return false;
//       }

//       const client = getRedisClient();
//       const exists = await client.exists(key);

//       return exists === 1;
//     } catch (error) {
//       logger.error('❌ Cache exists check failed', { error: error.message, key });
//       return false;
//     }
//   }

//   // ✅ Get TTL of a key
//   static async ttl(key) {
//     try {
//       if (!key) {
//         throw new Error('Key is required');
//       }

//       if (!this.isConnected()) {
//         return -1;
//       }

//       const client = getRedisClient();
//       const ttl = await client.ttl(key);

//       return ttl;
//     } catch (error) {
//       logger.error('❌ Cache TTL check failed', { error: error.message, key });
//       return -1;
//     }
//   }

//   // ✅ Get cache statistics
//   static async getStats() {
//     try {
//       if (!this.isConnected()) {
//         return null;
//       }

//       const client = getRedisClient();
//       const info = await client.info('memory');

//       const stats = {};
//       info.split('\r\n').forEach(line => {
//         if (line.includes(':')) {
//           const [key, value] = line.split(':');
//           if (key.includes('memory') || key.includes('keyspace')) {
//             stats[key] = value;
//           }
//         }
//       });

//       return {
//         ...stats,
//         connected: this.isConnected(),
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       logger.error('❌ Failed to get cache stats', { error: error.message });
//       return null;
//     }
//   }

//   // ✅ Health check
//   static async healthCheck() {
//     try {
//       if (!this.isConnected()) {
//         return { status: 'unhealthy', message: 'Not connected' };
//       }

//       const client = getRedisClient();
//       const start = Date.now();
//       await client.ping();
//       const latency = Date.now() - start;

//       return {
//         status: 'healthy',
//         latency: `${latency}ms`,
//         connected: true,
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       return {
//         status: 'unhealthy',
//         error: error.message,
//         connected: false,
//         timestamp: new Date().toISOString()
//       };
//     }
//   }

//   // ✅ Graceful shutdown
//   static async shutdown() {
//     try {
//       if (redisClient) {
//         logger.info('🛑 Shutting down Redis client...');
//         await redisClient.disconnect();
//         redisClient = null;
//         isConnected = false;
//         logger.info('✅ Redis client shutdown completed');
//       }
//     } catch (error) {
//       logger.error('❌ Error during Redis shutdown', { error: error.message });
//     }
//   }
// }

// // ✅ Export both the class and initialization function
// export default CacheUtil;
// export { initializeRedisClient, getRedisClient };

// // ✅ Example usage for 1M users:
// /*
// // Initialize in your app.js
// await CacheUtil.init();

// // Use throughout your application
// await CacheUtil.set('user:123', userData, 3600);
// const user = await CacheUtil.get('user:123');

// // Batch operations for better performance
// const users = await CacheUtil.mget(['user:1', 'user:2', 'user:3']);
// await CacheUtil.mset({ 'user:1': data1, 'user:2': data2 }, 3600);

// // Health monitoring
// const health = await CacheUtil.healthCheck();
// const stats = await CacheUtil.getStats();

// // Graceful shutdown
// process.on('SIGTERM', () => CacheUtil.shutdown());
// */



import logger from './logger.util.js';
import { AuditLog } from '../models/index.js';

class CacheUtil {
  static async init() {
    logger.info('⚠️ Redis not used — CacheUtil running in fallback mode');
  }

  static isConnected() {
    return false;
  }

  static async set(key, value, ttl = 3600) {
    logger.warn('❌ set() called but Redis is disabled', { key });
    return false;
  }

  static async get(key) {
    logger.warn('❌ get() called but Redis is disabled', { key });
    return null;
  }

  static async del(key) {
    logger.warn('❌ del() called but Redis is disabled', { key });
    return false;
  }

  static async incr(key, ttl = 60) {
    logger.warn('❌ incr() called but Redis is disabled', { key });
    return 0;
  }

  static async clearByPattern(pattern) {
    logger.warn('❌ clearByPattern() called but Redis is disabled', { pattern });

    // Log dummy audit event
    try {
      await AuditLog.logAction({
        userId: null,
        action: 'CACHE_CLEARED_FAKE',
        status: 'IGNORED',
        severity: 'LOW',
        metadata: { pattern, simulated: true },
      });
    } catch (e) {
      logger.warn('Audit skipped (fallback mode)', { error: e.message });
    }

    return 0;
  }

  static async _scanKeys(client, pattern) {
    logger.warn('❌ _scanKeys() called but Redis is disabled');
    return [];
  }

  static async mget(keys) {
    logger.warn('❌ mget() called but Redis is disabled', { keys });
    return {};
  }

  static async mset(keyValuePairs, ttl = 3600) {
    logger.warn('❌ mset() called but Redis is disabled');
    return false;
  }

  static async exists(key) {
    return false;
  }

  static async ttl(key) {
    return -1;
  }

  static async getStats() {
    return {
      connected: false,
      message: 'Redis is not connected or not used',
      timestamp: new Date().toISOString()
    };
  }

  static async healthCheck() {
    return {
      status: 'unhealthy',
      connected: false,
      message: 'Redis not initialized',
      timestamp: new Date().toISOString()
    };
  }

  static async shutdown() {
    logger.info('🔻 No Redis client to shutdown (fallback mode)');
  }
}

// Dummy exports to avoid refactor
const initializeRedisClient = async () => {
  logger.info('ℹ️ Redis init stub called');
};

const getRedisClient = () => {
  throw new Error('Redis client not available in fallback mode');
};

export default CacheUtil;
export { initializeRedisClient, getRedisClient };
