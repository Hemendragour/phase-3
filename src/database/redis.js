
/**
 * redis.js
 * Professional-level Redis cluster setup for auth-service-phase3-kafka
 * Configures Redis for caching
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import Redis from 'ioredis';
// import LoggerUtil from '../utils/logger.util.js';

// const REDIS_NODES = process.env.REDIS_NODES
//   ? JSON.parse(process.env.REDIS_NODES)
//   : [
//       { host: 'redis1', port: 7001 },
//       { host: 'redis2', port: 7001 },
//       { host: 'redis3', port: 7001 },
//     ];

// const REDIS_OPTIONS = {
//   redisOptions: {
//     password: process.env.REDIS_PASSWORD,
//     tls: process.env.NODE_ENV === 'production' ? {} : undefined,
//   },
//   slotsRefreshTimeout: 1000,
//   maxRetriesPerRequest: 5,
// };

// const redis = new Redis.Cluster(REDIS_NODES, REDIS_OPTIONS);

// redis.on('connect', () => {
//   LoggerUtil.info('Redis cluster connected successfully', { nodes: REDIS_NODES.length });
// });

// redis.on('error', (error) => {
//   LoggerUtil.error('Redis cluster error', { error: error.message });
// });

// async function disconnectRedis() {
//   try {
//     await redis.quit();
//     LoggerUtil.info('Redis cluster disconnected successfully');
//   } catch (error) {
//     LoggerUtil.error('Redis disconnection failed', { error: error.message });
//     throw error;
//   }
// }

// export { redis, disconnectRedis };


// import Redis from 'ioredis';
// import LoggerUtil from '../utils/logger.util.js';

// // Check if we're in development mode
// const isDevelopment = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;

// // Parse Redis nodes from environment or use defaults
// const REDIS_NODES = process.env.REDIS_NODES
//   ? JSON.parse(process.env.REDIS_NODES)
//   : isDevelopment
//   ? [{ host: 'localhost', port: 7001 }] // Single Redis instance for development
//   : [
//       { host: 'redis1', port: 7001 },
//       { host: 'redis2', port: 7001 },
//       { host: 'redis3', port: 7001 },
//     ];

// const REDIS_OPTIONS = {
//   redisOptions: {
//     password: process.env.REDIS_PASSWORD,
//     tls: process.env.NODE_ENV === 'production' ? {} : undefined,
//     // Add connection retry strategy
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       LoggerUtil.warn(`Redis cluster retry attempt ${times}`, { delay });
//       return delay;
//     },
//     connectTimeout: 10000,
//     maxRetriesPerRequest: 3,
//   },
//   slotsRefreshTimeout: 1000,
//   maxRetriesPerRequest: 5,
//   enableOfflineQueue: true,
//   enableReadyCheck: true,
//   // For development, we might not have a cluster
//   ...(isDevelopment && REDIS_NODES.length === 1 && {
//     enableOfflineQueue: false,
//     showFriendlyErrorStack: true,
//   }),
// };

// // Create Redis client - use Cluster for multiple nodes, regular Redis for single node
// let redis;

// if (REDIS_NODES.length > 1) {
//   // Use cluster for multiple nodes
//   redis = new Redis.Cluster(REDIS_NODES, REDIS_OPTIONS);
// } else {
//   // Use single instance for development
//   const node = REDIS_NODES[0];
//   redis = new Redis({
//     host: node.host,
//     port: node.port,
//     ...REDIS_OPTIONS.redisOptions,
//   });
// }

// // Connection event handlers
// redis.on('connect', () => {
//   LoggerUtil.info('Redis connected successfully', {
//     mode: REDIS_NODES.length > 1 ? 'cluster' : 'single',
//     nodes: REDIS_NODES.length
//   });
// });

// redis.on('ready', () => {
//   LoggerUtil.info('Redis ready to accept commands');
// });

// redis.on('error', (error) => {
//   LoggerUtil.error('Redis error', { error: error.message });
//   // Don't throw error in development to prevent app crash
//   if (!isDevelopment) {
//     throw error;
//   }
// });

// redis.on('reconnecting', () => {
//   LoggerUtil.warn('Redis reconnecting...');
// });

// // Graceful disconnection
// async function disconnectRedis() {
//   try {
//     await redis.quit();
//     LoggerUtil.info('Redis disconnected successfully');
//   } catch (error) {
//     LoggerUtil.error('Redis disconnection failed', { error: error.message });
//     throw error;
//   }
// }

// // Health check function
// async function checkRedisHealth() {
//   try {
//     await redis.ping();
//     return { status: 'healthy', connected: true };
//   } catch (error) {
//     return { status: 'unhealthy', connected: false, error: error.message };
//   }
// }

// export { redis, disconnectRedis, checkRedisHealth };



// import Redis from 'ioredis';
// import LoggerUtil from '../utils/logger.util.js';

// const isDevelopment = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;
// const useCluster = process.env.REDIS_CLUSTER_MODE === 'true';

// // Default Redis node setup
// const REDIS_NODES = process.env.REDIS_NODES
//   ? JSON.parse(process.env.REDIS_NODES)
//   : isDevelopment
//     ? [{ host: 'localhost', port: 7001 }]
//     : [
//       { host: 'auth-service-phase3-redis-node-1-1', port: 7001 },
//       { host: 'auth-service-phase3-redis-node-2-1', port: 7002 },
//       { host: 'auth-service-phase3-redis-node-3-1', port: 7003 },
//     ];

// // Redis options
// const REDIS_OPTIONS = {
//   redisOptions: {
//     password: process.env.REDIS_PASSWORD || undefined,
//     connectTimeout: 10000,
//     maxRetriesPerRequest: 3,
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       LoggerUtil.warn(`Redis cluster retry attempt ${times}`, { delay });
//       return delay;
//     },
//     ...(process.env.NODE_ENV === 'production' ? { tls: {} } : {}),
//   },
//   enableReadyCheck: true,
//   slotsRefreshTimeout: 1000,
//   maxRetriesPerRequest: 5,
//   enableOfflineQueue: true,
//   ...(isDevelopment && REDIS_NODES.length === 1 && {
//     enableOfflineQueue: false,
//     showFriendlyErrorStack: true,
//   }),
// };

// let redis;

// if (useCluster) {
//   redis = new Redis.Cluster(REDIS_NODES, REDIS_OPTIONS);
// } else {
//   const node = REDIS_NODES[0];
//   redis = new Redis({
//     host: node.host,
//     port: node.port,
//     ...REDIS_OPTIONS.redisOptions,
//   });
// }

// // Event listeners
// redis.on('connect', () => {
//   LoggerUtil.info('Redis connected successfully', {
//     mode: useCluster ? 'cluster' : 'single',
//     nodes: REDIS_NODES.length,
//   });
// });

// redis.on('ready', () => {
//   LoggerUtil.info('Redis ready to accept commands');
// });

// redis.on('error', (error) => {
//   LoggerUtil.error('Redis error', { error: error.message });
//   if (!isDevelopment) throw error;
// });

// redis.on('reconnecting', () => {
//   LoggerUtil.warn('Redis reconnecting...');
// });

// // Graceful shutdown
// async function disconnectRedis() {
//   try {
//     await redis.quit();
//     LoggerUtil.info('Redis disconnected successfully');
//   } catch (error) {
//     LoggerUtil.error('Redis disconnection failed', { error: error.message });
//     throw error;
//   }
// }

// // Health check
// async function checkRedisHealth() {
//   try {
//     await redis.ping();
//     return { status: 'healthy', connected: true };
//   } catch (error) {
//     return { status: 'unhealthy', connected: false, error: error.message };
//   }
// }

// export { redis, disconnectRedis, checkRedisHealth };


// import Redis from 'ioredis';
// import LoggerUtil from '../utils/logger.util.js';
// import redisConfig, { createRedisClient } from '../config/database/redis.config.js';

// const isDevelopment = process.env.NODE_ENV === 'development' || !process.env.NODE_ENV;

// let redis = null;
// let isConnected = false;
// let connectionAttempts = 0;

// // Initialize Redis with better error handling
// const initializeRedis = () => {
//   try {
//     LoggerUtil.info('Initializing Redis connection', {
//       mode: redisConfig.useCluster ? 'cluster' : 'single',
//       attempt: ++connectionAttempts
//     });

//     // Use the createRedisClient from redis.config.js
//     redis = createRedisClient();

//     // Set connection timeout
//     const connectionTimeout = setTimeout(() => {
//       if (!isConnected) {
//         LoggerUtil.error('Redis connection timeout');
//         // Don't exit in development
//         if (!isDevelopment) {
//           process.exit(1);
//         }
//       }
//     }, 15000);

//     // Event listeners for monitoring
//     redis.on('connect', () => {
//       clearTimeout(connectionTimeout);
//       isConnected = true;
//       connectionAttempts = 0;
//       LoggerUtil.info('Redis connected successfully', {
//         mode: redisConfig.useCluster ? 'cluster' : 'single',
//       });
//     });

//     redis.on('ready', () => {
//       LoggerUtil.info('Redis ready to accept commands');

//       // Log cluster info if in cluster mode
//       if (redisConfig.useCluster) {
//         try {
//           const nodes = redis.nodes('master');
//           LoggerUtil.info('Cluster master nodes:', {
//             count: nodes.length,
//             nodes: nodes.map(n => `${n.options.host}:${n.options.port}`)
//           });
//         } catch (e) {
//           // Ignore if not cluster
//         }
//       }
//     });

//     redis.on('error', (error) => {
//       LoggerUtil.error('Redis error', {
//         error: error.message,
//         code: error.code,
//         mode: redisConfig.useCluster ? 'cluster' : 'single'
//       });

//       // Specific error handling
//       if (error.code === 'ECONNREFUSED') {
//         if (redisConfig.useCluster) {
//           LoggerUtil.error('Redis cluster connection refused. Make sure all cluster nodes are running on ports 7000-7005');
//           LoggerUtil.info('Start cluster with: docker-compose -f docker-compose-redis-cluster.yml up -d');
//         } else {
//           LoggerUtil.error('Redis connection refused. Make sure Redis is running on port 7001');
//           LoggerUtil.info('Start Redis with: redis-server');
//         }
//       }
//     });

//     redis.on('reconnecting', (delay) => {
//       LoggerUtil.warn('Redis reconnecting...', { delay: delay || 0 });
//     });

//     redis.on('end', () => {
//       isConnected = false;
//       LoggerUtil.warn('Redis connection closed');
//     });

//     // Cluster specific events
//     if (redisConfig.useCluster) {
//       redis.on('node error', (error, node) => {
//         LoggerUtil.error('Redis cluster node error', {
//           node,
//           error: error.message
//         });
//       });
//     }

//   } catch (error) {
//     LoggerUtil.error('Failed to initialize Redis', { error: error.message });

//     // In development, continue without Redis
//     if (isDevelopment) {
//       LoggerUtil.warn('Continuing without Redis in development mode');
//       // redis is already a mock from createRedisClient
//       isConnected = true;
//     } else {
//       throw error;
//     }
//   }
// };

// // Initialize Redis on module load
// initializeRedis();

// // Graceful shutdown
// async function disconnectRedis() {
//   if (!redis || !isConnected) {
//     LoggerUtil.info('Redis already disconnected');
//     return;
//   }

//   try {
//     await redis.quit();
//     LoggerUtil.info('Redis disconnected successfully');
//   } catch (error) {
//     LoggerUtil.error('Redis disconnection failed', { error: error.message });
//     // Force disconnect
//     if (redis && redis.disconnect) {
//       redis.disconnect();
//     }
//   }
// }

// // Health check
// async function checkRedisHealth() {
//   try {
//     if (!redis) {
//       return {
//         status: 'unhealthy',
//         connected: false,
//         error: 'Redis client not initialized'
//       };
//     }

//     const start = Date.now();
//     const result = await redis.ping();
//     const latency = Date.now() - start;

//     const health = {
//       status: 'healthy',
//       connected: true,
//       latency: `${latency}ms`,
//       response: result,
//       mode: redisConfig.useCluster ? 'cluster' : 'single'
//     };

//     // Add cluster info if available
//     if (redisConfig.useCluster && redis.nodes) {
//       try {
//         const masterNodes = redis.nodes('master');
//         const slaveNodes = redis.nodes('slave');
//         health.cluster = {
//           masters: masterNodes.length,
//           slaves: slaveNodes.length,
//           total: masterNodes.length + slaveNodes.length
//         };
//       } catch (e) {
//         // Ignore cluster info errors
//       }
//     }

//     return health;
//   } catch (error) {
//     return {
//       status: 'unhealthy',
//       connected: false,
//       error: error.message
//     };
//   }
// }

// // Wrapper for safe Redis operations
// function withRedis(operation) {
//   return async (...args) => {
//     if (!redis) {
//       throw new Error('Redis client not initialized');
//     }

//     if (!isConnected && !isDevelopment) {
//       throw new Error('Redis not connected');
//     }

//     try {
//       return await operation.apply(redis, args);
//     } catch (error) {
//       LoggerUtil.error('Redis operation failed', {
//         operation: operation.name || 'unknown',
//         error: error.message
//       });
//       throw error;
//     }
//   };
// }

// // Export safe Redis operations
// export {
//   redis,
//   disconnectRedis,
//   checkRedisHealth,
//   withRedis,
//   isConnected
// };

// // Also export a default object for easier imports
// export default {
//   client: redis,
//   disconnect: disconnectRedis,
//   healthCheck: checkRedisHealth,
//   isConnected: () => isConnected,
//   // Common operations wrapped for safety
//   get: withRedis(async function get(key) { return redis.get(key); }),
//   set: withRedis(async function set(key, value, ...args) { return redis.set(key, value, ...args); }),
//   del: withRedis(async function del(...keys) { return redis.del(...keys); }),
//   exists: withRedis(async function exists(...keys) { return redis.exists(...keys); }),
//   expire: withRedis(async function expire(key, seconds) { return redis.expire(key, seconds); }),
//   // Cluster specific operations
//   mget: withRedis(async function mget(...keys) { return redis.mget(...keys); }),
//   mset: withRedis(async function mset(...args) { return redis.mset(...args); }),
// };

// src/database/redis.js - Redis Cluster Setup
// const Redis = require('ioredis');
// const logger = require('../utils/logger.util');

// class RedisClusterManager {
//   constructor() {
//     this.cluster = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//   }

//   // Initialize Redis Cluster for 5M users
//   async initializeCluster() {
//     try {
//       const clusterConfig = {
//         // Redis Cluster Nodes
//         nodes: [
//           { host: process.env.REDIS_NODE_1_HOST || 'redis-node-1', port: process.env.REDIS_NODE_1_PORT || 7001 },
//           { host: process.env.REDIS_NODE_2_HOST || 'redis-node-2', port: process.env.REDIS_NODE_2_PORT || 7002 },
//           { host: process.env.REDIS_NODE_3_HOST || 'redis-node-3', port: process.env.REDIS_NODE_3_PORT || 7003 },
//           { host: process.env.REDIS_NODE_4_HOST || 'redis-node-4', port: process.env.REDIS_NODE_4_PORT || 7004 },
//           { host: process.env.REDIS_NODE_5_HOST || 'redis-node-5', port: process.env.REDIS_NODE_5_PORT || 7005 },
//           { host: process.env.REDIS_NODE_6_HOST || 'redis-node-6', port: process.env.REDIS_NODE_6_PORT || 7006 }
//         ],

//         // Cluster Options for High Performance
//         options: {
//           // Connection settings
//           connectTimeout: 10000,
//           commandTimeout: 5000,
//           lazyConnect: true,
//           maxRetriesPerRequest: 3,
//           retryDelayOnFailover: 100,
//           enableOfflineQueue: false,

//           // Pool settings for 5M users
//           family: 4,
//           keepAlive: true,
//           maxMemoryPolicy: 'allkeys-lru',

//           // Cluster specific settings
//           enableReadyCheck: true,
//           redisOptions: {
//             password: process.env.REDIS_PASSWORD,
//             db: 0,
//             keyPrefix: 'auth:',

//             // Performance optimizations
//             compression: 'gzip',
//             maxMemoryPolicy: 'allkeys-lru',

//             // Connection pooling
//             connectionName: 'auth-service-pool',
//             connectTimeout: 60000,
//             lazyConnect: true
//           },

//           // Scaling settings
//           scaleReads: 'slave',
//           maxRedirections: 16,
//           retryDelayOnClusterDown: 300,

//           // Health check
//           enableAutoPipelining: true,
//           slotsRefreshTimeout: 10000,
//           slotsRefreshInterval: 5000
//         }
//       };

//       // Create cluster instance
//       this.cluster = new Redis.Cluster(clusterConfig.nodes, clusterConfig.options);

//       // Setup event handlers
//       this.setupEventHandlers();

//       // Wait for cluster to be ready
//       await this.cluster.ready;
//       this.isConnected = true;

//       logger.info('Redis Cluster connected successfully for 5M users', {
//         nodes: clusterConfig.nodes.length,
//         status: 'connected'
//       });

//       return this.cluster;

//     } catch (error) {
//       logger.error('Redis Cluster connection failed', { error: error.message });
//       throw error;
//     }
//   }

//   // Setup event handlers
//   setupEventHandlers() {
//     this.cluster.on('connect', () => {
//       logger.info('Redis Cluster: Connected to cluster');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//     });

//     this.cluster.on('ready', () => {
//       logger.info('Redis Cluster: Ready to accept commands');
//     });

//     this.cluster.on('error', (error) => {
//       logger.error('Redis Cluster Error', { error: error.message });
//       this.isConnected = false;
//     });

//     this.cluster.on('close', () => {
//       logger.warn('Redis Cluster: Connection closed');
//       this.isConnected = false;
//     });

//     this.cluster.on('reconnecting', () => {
//       this.retryAttempts++;
//       logger.info('Redis Cluster: Reconnecting...', { attempt: this.retryAttempts });
//     });

//     this.cluster.on('end', () => {
//       logger.warn('Redis Cluster: Connection ended');
//       this.isConnected = false;
//     });

//     this.cluster.on('node error', (error, node) => {
//       logger.error('Redis Node Error', { 
//         error: error.message, 
//         node: `${node.options.host}:${node.options.port}` 
//       });
//     });
//   }

//   // Get cluster instance
//   getCluster() {
//     if (!this.isConnected || !this.cluster) {
//       throw new Error('Redis cluster not connected');
//     }
//     return this.cluster;
//   }

//   // Health check
//   async healthCheck() {
//     try {
//       if (!this.cluster) return false;

//       const ping = await this.cluster.ping();
//       const info = await this.cluster.cluster('info');

//       return {
//         status: 'healthy',
//         ping: ping === 'PONG',
//         clusterInfo: info,
//         connected: this.isConnected
//       };
//     } catch (error) {
//       logger.error('Redis health check failed', { error: error.message });
//       return { status: 'unhealthy', error: error.message };
//     }
//   }

//   // Graceful shutdown
//   async disconnect() {
//     try {
//       if (this.cluster) {
//         await this.cluster.disconnect();
//         this.isConnected = false;
//         logger.info('Redis Cluster disconnected gracefully');
//       }
//     } catch (error) {
//       logger.error('Error during Redis disconnect', { error: error.message });
//     }
//   }

//   // Get cluster stats
//   async getClusterStats() {
//     try {
//       const nodes = this.cluster.nodes();
//       const stats = [];

//       for (const node of nodes) {
//         const info = await node.info();
//         const memory = await node.info('memory');

//         stats.push({
//           host: node.options.host,
//           port: node.options.port,
//           role: node.options.readOnly ? 'slave' : 'master',
//           memory: this.parseMemoryInfo(memory),
//           connections: this.parseConnectionInfo(info)
//         });
//       }

//       return stats;
//     } catch (error) {
//       logger.error('Failed to get cluster stats', { error: error.message });
//       return [];
//     }
//   }

//   // Parse memory info
//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human')) {
//         memory.peak = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   // Parse connection info
//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     let connections = 0;

//     lines.forEach(line => {
//       if (line.includes('connected_clients')) {
//         connections = parseInt(line.split(':')[1]);
//       }
//     });

//     return connections;
//   }
// }

// // Export singleton instance
// const redisClusterManager = new RedisClusterManager();

// module.exports = {
//   RedisClusterManager,
//   redisClusterManager,

//   // Initialize cluster
//   async initRedisCluster() {
//     return await redisClusterManager.initializeCluster();
//   },

//   // Get cluster instance
//   getRedisCluster() {
//     return redisClusterManager.getCluster();
//   },

//   // Health check
//   async redisHealthCheck() {
//     return await redisClusterManager.healthCheck();
//   },

//   // Disconnect
//   async disconnectRedis() {
//     return await redisClusterManager.disconnect();
//   }
// };


// import Redis from 'ioredis';
// import logger from '../utils/logger.util.js';

// class RedisClusterManager {
//   constructor() {
//     this.cluster = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//   }

//   // Initialize Redis Cluster for 5M users
//   async initializeCluster() {
//     try {
//       const clusterConfig = {
//         // Redis Cluster Nodes
//         nodes: [
//           { host: process.env.REDIS_NODE_1_HOST || 'redis-node-1', port: process.env.REDIS_NODE_1_PORT || 7001 },
//           { host: process.env.REDIS_NODE_2_HOST || 'redis-node-2', port: process.env.REDIS_NODE_2_PORT || 7002 },
//           { host: process.env.REDIS_NODE_3_HOST || 'redis-node-3', port: process.env.REDIS_NODE_3_PORT || 7003 },
//           { host: process.env.REDIS_NODE_4_HOST || 'redis-node-4', port: process.env.REDIS_NODE_4_PORT || 7004 },
//           { host: process.env.REDIS_NODE_5_HOST || 'redis-node-5', port: process.env.REDIS_NODE_5_PORT || 7005 },
//           { host: process.env.REDIS_NODE_6_HOST || 'redis-node-6', port: process.env.REDIS_NODE_6_PORT || 7006 }
//         ],

//         // Cluster Options for High Performance
//         options: {
//           // Connection settings
//           connectTimeout: 10000,
//           commandTimeout: 5000,
//           lazyConnect: true,
//           maxRetriesPerRequest: 3,
//           retryDelayOnFailover: 100,
//           enableOfflineQueue: false,

//           // Pool settings for 5M users
//           family: 4,
//           keepAlive: true,

//           // Cluster specific settings
//           enableReadyCheck: true,
//           redisOptions: {
//             password: process.env.REDIS_PASSWORD,
//             db: 0,
//             keyPrefix: 'auth:',

//             // Connection pooling
//             connectionName: 'auth-service-pool',
//             connectTimeout: 60000,
//             lazyConnect: true
//           },

//           // Scaling settings
//           scaleReads: 'slave',
//           maxRedirections: 16,
//           retryDelayOnClusterDown: 300,

//           // Health check
//           enableAutoPipelining: true,
//           slotsRefreshTimeout: 10000,
//           slotsRefreshInterval: 5000
//         }
//       };

//       // Create cluster instance
//       this.cluster = new Redis.Cluster(clusterConfig.nodes, clusterConfig.options);

//       // Setup event handlers
//       this.setupEventHandlers();

//       // Wait for cluster to be ready
//       await this.cluster.connect();
//       this.isConnected = true;

//       logger.info('Redis Cluster connected successfully for 5M users', {
//         nodes: clusterConfig.nodes.length,
//         status: 'connected'
//       });

//       return this.cluster;

//     } catch (error) {
//       logger.error('Redis Cluster connection failed', { error: error.message });
//       throw error;
//     }
//   }

//   // Setup event handlers
//   setupEventHandlers() {
//     this.cluster.on('connect', () => {
//       logger.info('Redis Cluster: Connected to cluster');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//     });

//     this.cluster.on('ready', () => {
//       logger.info('Redis Cluster: Ready to accept commands');
//     });

//     this.cluster.on('error', (error) => {
//       logger.error('Redis Cluster Error', { error: error.message });
//       this.isConnected = false;
//     });

//     this.cluster.on('close', () => {
//       logger.warn('Redis Cluster: Connection closed');
//       this.isConnected = false;
//     });

//     this.cluster.on('reconnecting', () => {
//       this.retryAttempts++;
//       logger.info('Redis Cluster: Reconnecting...', { attempt: this.retryAttempts });
//     });

//     this.cluster.on('end', () => {
//       logger.warn('Redis Cluster: Connection ended');
//       this.isConnected = false;
//     });

//     this.cluster.on('node error', (error, node) => {
//       logger.error('Redis Node Error', {
//         error: error.message,
//         node: `${node.options.host}:${node.options.port}`
//       });
//     });
//   }

//   // Get cluster instance
//   getCluster() {
//     if (!this.isConnected || !this.cluster) {
//       throw new Error('Redis cluster not connected');
//     }
//     return this.cluster;
//   }

//   // Health check
//   async healthCheck() {
//     try {
//       if (!this.cluster) return false;

//       const ping = await this.cluster.ping();
//       const info = await this.cluster.cluster('info');

//       return {
//         status: 'healthy',
//         ping: ping === 'PONG',
//         clusterInfo: info,
//         connected: this.isConnected
//       };
//     } catch (error) {
//       logger.error('Redis health check failed', { error: error.message });
//       return { status: 'unhealthy', error: error.message };
//     }
//   }

//   // Graceful shutdown
//   async disconnect() {
//     try {
//       if (this.cluster) {
//         await this.cluster.disconnect();
//         this.isConnected = false;
//         logger.info('Redis Cluster disconnected gracefully');
//       }
//     } catch (error) {
//       logger.error('Error during Redis disconnect', { error: error.message });
//     }
//   }

//   // Get cluster stats
//   async getClusterStats() {
//     try {
//       const nodes = this.cluster.nodes();
//       const stats = [];

//       for (const node of nodes) {
//         const info = await node.info();
//         const memory = await node.info('memory');

//         stats.push({
//           host: node.options.host,
//           port: node.options.port,
//           role: node.options.readOnly ? 'slave' : 'master',
//           memory: this.parseMemoryInfo(memory),
//           connections: this.parseConnectionInfo(info)
//         });
//       }

//       return stats;
//     } catch (error) {
//       logger.error('Failed to get cluster stats', { error: error.message });
//       return [];
//     }
//   }

//   // Parse memory info
//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human')) {
//         memory.peak = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   // Parse connection info
//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     let connections = 0;

//     lines.forEach(line => {
//       if (line.includes('connected_clients')) {
//         connections = parseInt(line.split(':')[1]);
//       }
//     });

//     return connections;
//   }
// }

// // Export singleton instance
// const redisClusterManager = new RedisClusterManager();

// // Named exports
// export { RedisClusterManager, redisClusterManager };

// // Initialize cluster
// export async function initRedisCluster() {
//   return await redisClusterManager.initializeCluster();
// }

// // Get cluster instance
// export function getRedisCluster() {
//   return redisClusterManager.getCluster();
// }

// // Health check
// export async function redisHealthCheck() {
//   return await redisClusterManager.healthCheck();
// }

// // Disconnect
// export async function disconnectRedis() {
//   return await redisClusterManager.disconnect();
// }

// // Default export - main redis instance
// export const redis = redisClusterManager;


// import Redis from 'ioredis';
// import logger from '../utils/logger.util.js';

// class RedisClusterManager {
//   constructor() {
//     this.cluster = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//     this.connectionPromise = null; // Track connection promise
//   }

//   async initializeCluster() {
//     // Prevent multiple simultaneous connection attempts
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._connectToCluster();
//     return this.connectionPromise;
//   }

//   async _connectToCluster() {
//     try {
//       const clusterNodes = [
//         { host: process.env.REDIS_NODE_1_HOST || 'redis-node-1', port: parseInt(process.env.REDIS_NODE_1_PORT) || 7001 },
//         { host: process.env.REDIS_NODE_2_HOST || 'redis-node-2', port: parseInt(process.env.REDIS_NODE_2_PORT) || 7002 },
//         { host: process.env.REDIS_NODE_3_HOST || 'redis-node-3', port: parseInt(process.env.REDIS_NODE_3_PORT) || 7003 },
//         { host: process.env.REDIS_NODE_4_HOST || 'redis-node-4', port: parseInt(process.env.REDIS_NODE_4_PORT) || 7004 },
//         { host: process.env.REDIS_NODE_5_HOST || 'redis-node-5', port: parseInt(process.env.REDIS_NODE_5_PORT) || 7005 },
//         { host: process.env.REDIS_NODE_6_HOST || 'redis-node-6', port: parseInt(process.env.REDIS_NODE_6_PORT) || 7006 }
//       ];

//       const clusterOptions = {
//         redisOptions: {
//           password: process.env.REDIS_PASSWORD,
//           db: 0,
//           keyPrefix: 'auth:',
//           connectionName: 'auth-service-pool',
//           connectTimeout: 15000, // Increased timeout
//           lazyConnect: true, // Don't connect immediately
//           retryDelayOnFailover: 100,
//           maxRetriesPerRequest: 3,
//           family: 4,
//           keepAlive: true,
//           // Add connection pooling
//           socket: {
//             keepAlive: true,
//             keepAliveInitialDelay: 60000,
//           }
//         },
//         scaleReads: 'slave',
//         maxRedirections: 16,
//         enableReadyCheck: true,
//         enableAutoPipelining: true,
//         slotsRefreshTimeout: 15000, // Increased
//         slotsRefreshInterval: 10000, // Increased
//         retryDelayOnFailover: 100,
//         retryDelayOnClusterDown: 300,
//         maxRetriesPerRequest: 3,
//         // Add these for better error handling
//         enableOfflineQueue: false, // Fail fast instead of queuing
//         lazyConnect: true,
//         // Cluster-specific options
//         clusterRetryCount: 5,
//         clusterRetryDelay: 1000,
//       };

//       // Clean up existing connection if any
//       if (this.cluster) {
//         await this.disconnect();
//       }

//       this.cluster = new Redis.Cluster(clusterNodes, clusterOptions);
//       this.setupEventHandlers();

//       // Actually connect
//       await this.cluster.connect();

//       this.isConnected = true;
//       this.retryAttempts = 0;

//       logger.info('✅ Redis Cluster connected successfully', {
//         nodes: clusterNodes.length,
//         status: 'connected',
//         totalNodes: this.cluster.nodes().length
//       });

//       return this.cluster;

//     } catch (error) {
//       logger.error('❌ Redis Cluster connection failed', { 
//         error: error.message,
//         stack: error.stack,
//         attempt: this.retryAttempts + 1
//       });

//       this.isConnected = false;
//       this.connectionPromise = null;

//       // Auto-retry logic
//       if (this.retryAttempts < this.maxRetries) {
//         this.retryAttempts++;
//         logger.info(`Retrying Redis connection in 2 seconds... (${this.retryAttempts}/${this.maxRetries})`);
//         await new Promise(resolve => setTimeout(resolve, 2000));
//         return this._connectToCluster();
//       }

//       throw error;
//     }
//   }

//   setupEventHandlers() {
//     this.cluster.on('connect', () => {
//       logger.info('Redis Cluster: Connected');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//     });

//     this.cluster.on('ready', () => {
//       logger.info('Redis Cluster: Ready to accept commands');
//       this.isConnected = true;
//     });

//     this.cluster.on('error', (error) => {
//       logger.error('Redis Cluster Error', { 
//         error: error.message,
//         code: error.code 
//       });
//       this.isConnected = false;
//     });

//     this.cluster.on('close', () => {
//       logger.warn('Redis Cluster: Connection closed');
//       this.isConnected = false;
//     });

//     this.cluster.on('reconnecting', () => {
//       this.retryAttempts++;
//       logger.info('Redis Cluster: Reconnecting...', { attempt: this.retryAttempts });
//     });

//     this.cluster.on('end', () => {
//       logger.warn('Redis Cluster: Connection ended');
//       this.isConnected = false;
//       this.connectionPromise = null;
//     });

//     this.cluster.on('node error', (error, node) => {
//       logger.error('Redis Node Error', {
//         error: error.message,
//         node: `${node.options.host}:${node.options.port}`,
//         code: error.code
//       });
//     });

//     // Add +node events for cluster topology changes
//     this.cluster.on('+node', (node) => {
//       logger.info('Redis: Node added to cluster', {
//         node: `${node.options.host}:${node.options.port}`
//       });
//     });

//     this.cluster.on('-node', (node) => {
//       logger.warn('Redis: Node removed from cluster', {
//         node: `${node.options.host}:${node.options.port}`
//       });
//     });
//   }

//   getCluster() {
//     if (!this.isConnected || !this.cluster) {
//       throw new Error('Redis cluster not connected. Call initializeCluster() first.');
//     }
//     return this.cluster;
//   }

//   // Safe getter that won't throw
//   getClusterSafe() {
//     if (!this.isConnected || !this.cluster) {
//       logger.warn('Redis cluster not available, returning null');
//       return null;
//     }
//     return this.cluster;
//   }

//   async healthCheck() {
//     try {
//       if (!this.cluster) {
//         return { status: 'unhealthy', error: 'Cluster not initialized' };
//       }

//       const startTime = Date.now();
//       const ping = await this.cluster.ping();
//       const pingTime = Date.now() - startTime;

//       // Get cluster info
//       const clusterInfo = await this.cluster.cluster('info');
//       const clusterNodes = await this.cluster.cluster('nodes');

//       // Parse cluster state
//       const clusterState = clusterInfo.split('\r\n').find(line => 
//         line.startsWith('cluster_state:')
//       )?.split(':')[1];

//       return {
//         status: clusterState === 'ok' ? 'healthy' : 'degraded',
//         ping: ping === 'PONG',
//         pingTime: `${pingTime}ms`,
//         clusterState,
//         connected: this.isConnected,
//         nodesCount: this.cluster.nodes().length,
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       logger.error('Redis health check failed', { error: error.message });
//       return { 
//         status: 'unhealthy', 
//         error: error.message,
//         timestamp: new Date().toISOString()
//       };
//     }
//   }

//   async disconnect() {
//     try {
//       if (this.cluster) {
//         this.isConnected = false;
//         await this.cluster.disconnect();
//         this.cluster = null;
//         this.connectionPromise = null;
//         logger.info('Redis Cluster disconnected gracefully');
//       }
//     } catch (error) {
//       logger.error('Error during Redis disconnect', { error: error.message });
//     }
//   }

//   async getClusterStats() {
//     try {
//       if (!this.cluster) {
//         return [];
//       }

//       const nodes = this.cluster.nodes();
//       const stats = [];

//       for (const node of nodes) {
//         try {
//           const info = await node.info();
//           const memory = await node.info('memory');
//           const replication = await node.info('replication');

//           stats.push({
//             host: node.options.host,
//             port: node.options.port,
//             role: this.parseRole(replication),
//             memory: this.parseMemoryInfo(memory),
//             connections: this.parseConnectionInfo(info),
//             uptime: this.parseUptimeInfo(info),
//             status: 'online'
//           });
//         } catch (nodeError) {
//           stats.push({
//             host: node.options.host,
//             port: node.options.port,
//             status: 'offline',
//             error: nodeError.message
//           });
//         }
//       }

//       return stats;
//     } catch (error) {
//       logger.error('Failed to get cluster stats', { error: error.message });
//       return [];
//     }
//   }

//   parseRole(replicationInfo) {
//     const lines = replicationInfo.split('\r\n');
//     const roleLine = lines.find(line => line.startsWith('role:'));
//     return roleLine ? roleLine.split(':')[1] : 'unknown';
//   }

//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human:')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human:')) {
//         memory.peak = line.split(':')[1];
//       }
//       if (line.includes('maxmemory_human:')) {
//         memory.max = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     const connLine = lines.find(line => line.startsWith('connected_clients:'));
//     return connLine ? parseInt(connLine.split(':')[1]) : 0;
//   }

//   parseUptimeInfo(info) {
//     const lines = info.split('\r\n');
//     const uptimeLine = lines.find(line => line.startsWith('uptime_in_seconds:'));
//     if (uptimeLine) {
//       const seconds = parseInt(uptimeLine.split(':')[1]);
//       return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm';
//     }
//     return 'unknown';
//   }

//   // Utility method to execute commands with retry
//   async executeWithRetry(command, ...args) {
//     const maxRetries = 3;
//     let lastError;

//     for (let i = 0; i < maxRetries; i++) {
//       try {
//         const cluster = this.getClusterSafe();
//         if (!cluster) {
//           throw new Error('Cluster not available');
//         }

//         return await cluster[command](...args);
//       } catch (error) {
//         lastError = error;

//         if (error.message.includes('MOVED') || error.message.includes('ASK')) {
//           // Cluster topology changed, retry immediately
//           continue;
//         }

//         if (i < maxRetries - 1) {
//           await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
//         }
//       }
//     }

//     throw lastError;
//   }
// }

// const redisClusterManager = new RedisClusterManager();

// export { RedisClusterManager, redisClusterManager };

// export async function initRedisCluster() {
//   return await redisClusterManager.initializeCluster();
// }

// export function getRedisCluster() {
//   return redisClusterManager.getCluster();
// }

// export function getRedisClusterSafe() {
//   return redisClusterManager.getClusterSafe();
// }

// export async function redisHealthCheck() {
//   return await redisClusterManager.healthCheck();
// }

// export async function disconnectRedis() {
//   return await redisClusterManager.disconnect();
// }

// export const redis = redisClusterManager;


// import Redis from 'ioredis';
// import logger from '../utils/logger.util.js';

// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//     this.connectionPromise = null; // Track connection promise
//   }

//   async initialize() {
//     // Prevent multiple simultaneous connection attempts
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._connectToRedis();
//     return this.connectionPromise;
//   }

//   async _connectToRedis() {
//     try {
//       const redisConfig = {
//         host: process.env.REDIS_HOST || '127.0.0.1',
//         port: parseInt(process.env.REDIS_PORT) || 7001,
//         password: process.env.REDIS_PASSWORD || 'redis123',
//         db: 0,
//         keyPrefix: 'auth:',
//         connectionName: 'auth-service',
//         connectTimeout: 15000,
//         lazyConnect: true, // Don't connect immediately
//         retryDelayOnFailover: 100,
//         maxRetriesPerRequest: 3,
//         family: 4,
//         keepAlive: true,
//         // Enhanced connection options
//         socket: {
//           keepAlive: true,
//           keepAliveInitialDelay: 60000,
//         },
//         // Performance optimizations
//         enableReadyCheck: true,
//         enableOfflineQueue: false, // Fail fast instead of queuing
//         // Retry strategy
//         retryStrategy: (times) => {
//           const delay = Math.min(times * 100, 3000);
//           logger.info(`🔄 Redis retry attempt ${times}, delay: ${delay}ms`);
//           return delay;
//         },
//         // Reconnection logic
//         reconnectOnError: (err) => {
//           const targetErrors = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT'];
//           const shouldReconnect = targetErrors.some(error => 
//             err.message.includes(error)
//           );

//           if (shouldReconnect) {
//             logger.info('🔄 Reconnecting due to error:', err.message);
//           }

//           return shouldReconnect;
//         }
//       };

//       // Clean up existing connection if any
//       if (this.client) {
//         await this.disconnect();
//       }

//       this.client = new Redis(redisConfig);
//       this.setupEventHandlers();

//       // Actually connect
//       await this.client.connect();

//       this.isConnected = true;
//       this.retryAttempts = 0;

//       logger.info('✅ Redis connected successfully', {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         status: 'connected'
//       });

//       return this.client;

//     } catch (error) {
//       logger.error('❌ Redis connection failed', { 
//         error: error.message,
//         stack: error.stack,
//         attempt: this.retryAttempts + 1
//       });

//       this.isConnected = false;
//       this.connectionPromise = null;

//       // Auto-retry logic
//       if (this.retryAttempts < this.maxRetries) {
//         this.retryAttempts++;
//         logger.info(`Retrying Redis connection in 2 seconds... (${this.retryAttempts}/${this.maxRetries})`);
//         await new Promise(resolve => setTimeout(resolve, 2000));
//         return this._connectToRedis();
//       }

//       throw error;
//     }
//   }

//   setupEventHandlers() {
//     this.client.on('connect', () => {
//       logger.info('✅ Redis: Connected');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//     });

//     this.client.on('ready', () => {
//       logger.info('🎯 Redis: Ready to accept commands');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       logger.error('❌ Redis Error', { 
//         error: error.message,
//         code: error.code 
//       });
//       this.isConnected = false;
//     });

//     this.client.on('close', () => {
//       logger.warn('🔌 Redis: Connection closed');
//       this.isConnected = false;
//     });

//     this.client.on('reconnecting', () => {
//       this.retryAttempts++;
//       logger.info('🔄 Redis: Reconnecting...', { attempt: this.retryAttempts });
//     });

//     this.client.on('end', () => {
//       logger.warn('🔚 Redis: Connection ended');
//       this.isConnected = false;
//       this.connectionPromise = null;
//     });
//   }

//   getClient() {
//     if (!this.isConnected || !this.client) {
//       throw new Error('Redis not connected. Call initialize() first.');
//     }
//     return this.client;
//   }

//   // Safe getter that won't throw
//   getClientSafe() {
//     if (!this.isConnected || !this.client) {
//       logger.warn('Redis not available, returning null');
//       return null;
//     }
//     return this.client;
//   }

//   async healthCheck() {
//     try {
//       if (!this.client) {
//         return { status: 'unhealthy', error: 'Client not initialized' };
//       }

//       const startTime = Date.now();
//       const ping = await this.client.ping();
//       const pingTime = Date.now() - startTime;

//       // Get Redis info
//       const info = await this.client.info();
//       const memory = await this.client.info('memory');
//       const replication = await this.client.info('replication');

//       return {
//         status: 'healthy',
//         ping: ping === 'PONG',
//         pingTime: `${pingTime}ms`,
//         connected: this.isConnected,
//         role: this.parseRole(replication),
//         memory: this.parseMemoryInfo(memory),
//         connections: this.parseConnectionInfo(info),
//         uptime: this.parseUptimeInfo(info),
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       logger.error('Redis health check failed', { error: error.message });
//       return { 
//         status: 'unhealthy', 
//         error: error.message,
//         timestamp: new Date().toISOString()
//       };
//     }
//   }

//   async disconnect() {
//     try {
//       if (this.client) {
//         this.isConnected = false;
//         await this.client.disconnect();
//         this.client = null;
//         this.connectionPromise = null;
//         logger.info('✅ Redis disconnected gracefully');
//       }
//     } catch (error) {
//       logger.error('❌ Error during Redis disconnect', { error: error.message });
//     }
//   }

//   async getStats() {
//     try {
//       if (!this.client) {
//         return null;
//       }

//       const info = await this.client.info();
//       const memory = await this.client.info('memory');
//       const replication = await this.client.info('replication');
//       const stats = await this.client.info('stats');

//       return {
//         host: process.env.REDIS_HOST || '127.0.0.1',
//         port: parseInt(process.env.REDIS_PORT) || 7001,
//         role: this.parseRole(replication),
//         memory: this.parseMemoryInfo(memory),
//         connections: this.parseConnectionInfo(info),
//         uptime: this.parseUptimeInfo(info),
//         operations: this.parseOperationsInfo(stats),
//         status: 'online'
//       };
//     } catch (error) {
//       logger.error('Failed to get Redis stats', { error: error.message });
//       return {
//         host: process.env.REDIS_HOST || '127.0.0.1',
//         port: parseInt(process.env.REDIS_PORT) || 7001,
//         status: 'offline',
//         error: error.message
//       };
//     }
//   }

//   parseRole(replicationInfo) {
//     const lines = replicationInfo.split('\r\n');
//     const roleLine = lines.find(line => line.startsWith('role:'));
//     return roleLine ? roleLine.split(':')[1] : 'unknown';
//   }

//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human:')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human:')) {
//         memory.peak = line.split(':')[1];
//       }
//       if (line.includes('maxmemory_human:')) {
//         memory.max = line.split(':')[1];
//       }
//       if (line.includes('used_memory_rss_human:')) {
//         memory.rss = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     const connLine = lines.find(line => line.startsWith('connected_clients:'));
//     return connLine ? parseInt(connLine.split(':')[1]) : 0;
//   }

//   parseUptimeInfo(info) {
//     const lines = info.split('\r\n');
//     const uptimeLine = lines.find(line => line.startsWith('uptime_in_seconds:'));
//     if (uptimeLine) {
//       const seconds = parseInt(uptimeLine.split(':')[1]);
//       return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm';
//     }
//     return 'unknown';
//   }

//   parseOperationsInfo(stats) {
//     const lines = stats.split('\r\n');
//     const operations = {};

//     lines.forEach(line => {
//       if (line.includes('total_commands_processed:')) {
//         operations.total = parseInt(line.split(':')[1]);
//       }
//       if (line.includes('instantaneous_ops_per_sec:')) {
//         operations.opsPerSec = parseInt(line.split(':')[1]);
//       }
//       if (line.includes('total_net_input_bytes:')) {
//         operations.inputBytes = parseInt(line.split(':')[1]);
//       }
//       if (line.includes('total_net_output_bytes:')) {
//         operations.outputBytes = parseInt(line.split(':')[1]);
//       }
//     });

//     return operations;
//   }

//   // Utility method to execute commands with retry
//   async executeWithRetry(command, ...args) {
//     const maxRetries = 3;
//     let lastError;

//     for (let i = 0; i < maxRetries; i++) {
//       try {
//         const client = this.getClientSafe();
//         if (!client) {
//           throw new Error('Redis client not available');
//         }

//         return await client[command](...args);
//       } catch (error) {
//         lastError = error;

//         if (i < maxRetries - 1) {
//           await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
//         }
//       }
//     }

//     throw lastError;
//   }

//   // Common Redis operations with error handling
//   async set(key, value, ttl = null) {
//     try {
//       const client = this.getClient();
//       if (ttl) {
//         return await client.setex(key, ttl, JSON.stringify(value));
//       }
//       return await client.set(key, JSON.stringify(value));
//     } catch (error) {
//       logger.error('Redis SET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async get(key) {
//     try {
//       const client = this.getClient();
//       const value = await client.get(key);
//       return value ? JSON.parse(value) : null;
//     } catch (error) {
//       logger.error('Redis GET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async del(key) {
//     try {
//       const client = this.getClient();
//       return await client.del(key);
//     } catch (error) {
//       logger.error('Redis DEL failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async exists(key) {
//     try {
//       const client = this.getClient();
//       return await client.exists(key);
//     } catch (error) {
//       logger.error('Redis EXISTS failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async expire(key, seconds) {
//     try {
//       const client = this.getClient();
//       return await client.expire(key, seconds);
//     } catch (error) {
//       logger.error('Redis EXPIRE failed', { key, error: error.message });
//       throw error;
//     }
//   }
// }

// const redisManager = new RedisManager();

// export { RedisManager, redisManager };

// export async function initRedis() {
//   return await redisManager.initialize();
// }

// export function getRedis() {
//   return redisManager.getClient();
// }

// export function getRedisSafe() {
//   return redisManager.getClientSafe();
// }

// export async function redisHealthCheck() {
//   return await redisManager.healthCheck();
// }

// export async function disconnectRedis() {
//   return await redisManager.disconnect();
// }

// export const redis = redisManager;


// import Redis from 'ioredis';
// import logger from '../utils/logger.util.js';

// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//     this.connectionPromise = null;

//     // Stats tracking
//     this.stats = {
//       operations: {
//         total: 0,
//         successful: 0,
//         failed: 0,
//         get: 0,
//         set: 0,
//         del: 0,
//         ping: 0,
//         other: 0
//       },
//       timing: {
//         totalResponseTime: 0,
//         averageResponseTime: 0,
//         minResponseTime: Infinity,
//         maxResponseTime: 0,
//         lastOperationTime: null
//       },
//       connection: {
//         totalConnections: 0,
//         totalDisconnections: 0,
//         totalReconnections: 0,
//         totalErrors: 0,
//         lastConnectedAt: null,
//         lastDisconnectedAt: null,
//         connectionUptime: 0
//       },
//       performance: {
//         operationsPerSecond: 0,
//         lastResetTime: Date.now(),
//         operationTimestamps: []
//       }
//     };
//   }

//   // Track operation stats
//   trackOperation(operation, startTime, success = true) {
//     const endTime = Date.now();
//     const responseTime = endTime - startTime;

//     this.stats.operations.total++;
//     this.stats.operations[operation] = (this.stats.operations[operation] || 0) + 1;

//     if (success) {
//       this.stats.operations.successful++;
//     } else {
//       this.stats.operations.failed++;
//     }

//     // Timing stats
//     this.stats.timing.totalResponseTime += responseTime;
//     this.stats.timing.averageResponseTime = this.stats.timing.totalResponseTime / this.stats.operations.total;
//     this.stats.timing.minResponseTime = Math.min(this.stats.timing.minResponseTime, responseTime);
//     this.stats.timing.maxResponseTime = Math.max(this.stats.timing.maxResponseTime, responseTime);
//     this.stats.timing.lastOperationTime = endTime;

//     // Performance tracking
//     this.stats.performance.operationTimestamps.push(endTime);
//     this.calculateOpsPerSecond();

//     // Keep only last 100 timestamps for performance calculation
//     if (this.stats.performance.operationTimestamps.length > 100) {
//       this.stats.performance.operationTimestamps = this.stats.performance.operationTimestamps.slice(-100);
//     }
//   }

//   calculateOpsPerSecond() {
//     const now = Date.now();
//     const oneSecondAgo = now - 1000;
//     const recentOps = this.stats.performance.operationTimestamps.filter(timestamp => timestamp > oneSecondAgo);
//     this.stats.performance.operationsPerSecond = recentOps.length;
//   }

//   // Single Redis instance configuration (NO CLUSTER)
//   getRedisConfig() {
//     const host = process.env.REDIS_HOST || '127.0.0.1';
//     const port = this.validatePort(process.env.REDIS_PORT);
//     const password = process.env.REDIS_PASSWORD || 'redis123';

//     logger.info('Redis configuration (single instance)', { 
//       host, 
//       port, 
//       hasPassword: !!password 
//     });

//     return { host, port, password };
//   }

//   validatePort(portEnv) {
//     const defaultPort = 6379; // Standard Redis port, not cluster port

//     if (portEnv === undefined || portEnv === null || portEnv === '') {
//       logger.info(`Using default Redis port: ${defaultPort}`);
//       return defaultPort;
//     }

//     const port = parseInt(portEnv, 10);

//     if (isNaN(port)) {
//       logger.error(`Invalid REDIS_PORT "${portEnv}" - not a number. Using default: ${defaultPort}`);
//       return defaultPort;
//     }

//     if (port < 1 || port > 65535) {
//       logger.error(`Invalid REDIS_PORT "${portEnv}" - out of range. Using default: ${defaultPort}`);
//       return defaultPort;
//     }

//     return port;
//   }

//   async initialize() {
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._connectToRedis();
//     return this.connectionPromise;
//   }

//   async _connectToRedis() {
//     try {
//       const { host, port, password } = this.getRedisConfig();

//       // SINGLE REDIS INSTANCE CONFIG - NO CLUSTER
//       const redisConfig = {
//         host,
//         port,
//         password,
//         db: 0,
//         keyPrefix: 'auth:',
//         connectionName: 'auth-service',
//         connectTimeout: 10000,      // Reduced timeout
//         commandTimeout: 5000,       // Command timeout
//         lazyConnect: true,
//         maxRetriesPerRequest: 3,
//         family: 4,
//         keepAlive: true,

//         // Single instance optimizations
//         enableReadyCheck: true,
//         enableOfflineQueue: false,

//         // Simple retry strategy for single instance
//         retryStrategy: (times) => {
//           if (times > 10) {
//             logger.error('Redis retry limit exceeded');
//             return null; // Stop retrying
//           }

//           const delay = Math.min(times * 200, 2000);
//           logger.info(`🔄 Redis retry attempt ${times}, delay: ${delay}ms`);
//           return delay;
//         },

//         // Reconnection for single instance
//         reconnectOnError: (err) => {
//           const targetErrors = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET'];
//           const shouldReconnect = targetErrors.some(error => 
//             err.message.includes(error)
//           );

//           if (shouldReconnect) {
//             logger.warn('🔄 Reconnecting due to error:', err.message);
//           }

//           return shouldReconnect;
//         }
//       };

//       // Clean up existing connection
//       if (this.client) {
//         await this.disconnect();
//       }

//       // Create single Redis instance (NOT cluster)
//       this.client = new Redis(redisConfig);
//       this.setupEventHandlers();

//       // Connect
//       await this.client.connect();

//       this.isConnected = true;
//       this.retryAttempts = 0;
//       this.stats.connection.totalConnections++;
//       this.stats.connection.lastConnectedAt = Date.now();

//       logger.info('✅ Redis connected successfully (single instance)', {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         status: 'connected'
//       });

//       return this.client;

//     } catch (error) {
//       this.stats.connection.totalErrors++;
//       logger.error('❌ Redis connection failed', { 
//         error: error.message,
//         attempt: this.retryAttempts + 1
//       });

//       this.isConnected = false;
//       this.connectionPromise = null;

//       if (this.retryAttempts < this.maxRetries) {
//         this.retryAttempts++;
//         logger.info(`Retrying Redis connection in 3 seconds... (${this.retryAttempts}/${this.maxRetries})`);
//         await new Promise(resolve => setTimeout(resolve, 3000));
//         return this._connectToRedis();
//       }

//       throw new Error(`Redis connection failed after ${this.maxRetries} attempts: ${error.message}`);
//     }
//   }

//   setupEventHandlers() {
//     this.client.on('connect', () => {
//       logger.info('✅ Redis: Connected to single instance');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//       this.stats.connection.lastConnectedAt = Date.now();
//     });

//     this.client.on('ready', () => {
//       logger.info('🎯 Redis: Ready to accept commands');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       logger.error('❌ Redis Error', { 
//         error: error.message,
//         code: error.code 
//       });
//       this.isConnected = false;
//       this.stats.connection.totalErrors++;
//     });

//     this.client.on('close', () => {
//       logger.warn('🔌 Redis: Connection closed');
//       this.isConnected = false;
//       this.stats.connection.totalDisconnections++;
//       this.stats.connection.lastDisconnectedAt = Date.now();
//     });

//     this.client.on('reconnecting', (delay) => {
//       this.retryAttempts++;
//       this.stats.connection.totalReconnections++;
//       logger.info('🔄 Redis: Reconnecting...', { 
//         attempt: this.retryAttempts,
//         delay: `${delay}ms`
//       });
//     });

//     this.client.on('end', () => {
//       logger.warn('🔚 Redis: Connection ended');
//       this.isConnected = false;
//       this.connectionPromise = null;
//     });
//   }

//   getClient() {
//     if (!this.isConnected || !this.client) {
//       throw new Error('Redis not connected. Call initialize() first.');
//     }
//     return this.client;
//   }

//   getClientSafe() {
//     if (!this.isConnected || !this.client) {
//       logger.warn('Redis not available, returning null');
//       return null;
//     }
//     return this.client;
//   }

//   // Enhanced health check with stats
//   async healthCheck() {
//     const startTime = Date.now();

//     try {
//       if (!this.client) {
//         return { status: 'unhealthy', error: 'Client not initialized' };
//       }

//       const ping = await this.client.ping();
//       const pingTime = Date.now() - startTime;
//       this.trackOperation('ping', startTime, true);

//       const info = await this.client.info();
//       const memory = await this.client.info('memory');

//       // Calculate connection uptime
//       const uptime = this.stats.connection.lastConnectedAt 
//         ? Date.now() - this.stats.connection.lastConnectedAt 
//         : 0;

//       return {
//         status: 'healthy',
//         ping: ping === 'PONG',
//         pingTime: `${pingTime}ms`,
//         connected: this.isConnected,
//         mode: 'standalone', // Not cluster
//         memory: this.parseMemoryInfo(memory),
//         connections: this.parseConnectionInfo(info),
//         uptime: this.parseUptimeInfo(info),
//         connectionUptime: this.formatUptime(uptime),
//         stats: this.getStats(),
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       this.trackOperation('ping', startTime, false);
//       logger.error('Redis health check failed', { error: error.message });
//       return { 
//         status: 'unhealthy', 
//         error: error.message,
//         stats: this.getStats(),
//         timestamp: new Date().toISOString()
//       };
//     }
//   }

//   // Get comprehensive stats
//   getStats() {
//     const now = Date.now();
//     const uptime = this.stats.connection.lastConnectedAt 
//       ? now - this.stats.connection.lastConnectedAt 
//       : 0;

//     return {
//       operations: {
//         ...this.stats.operations,
//         successRate: this.stats.operations.total > 0 
//           ? ((this.stats.operations.successful / this.stats.operations.total) * 100).toFixed(2) + '%'
//           : '0%',
//         errorRate: this.stats.operations.total > 0 
//           ? ((this.stats.operations.failed / this.stats.operations.total) * 100).toFixed(2) + '%'
//           : '0%'
//       },
//       timing: {
//         ...this.stats.timing,
//         averageResponseTime: this.stats.timing.averageResponseTime.toFixed(2) + 'ms',
//         minResponseTime: this.stats.timing.minResponseTime === Infinity ? 'N/A' : this.stats.timing.minResponseTime + 'ms',
//         maxResponseTime: this.stats.timing.maxResponseTime + 'ms'
//       },
//       connection: {
//         ...this.stats.connection,
//         uptime: this.formatUptime(uptime),
//         isConnected: this.isConnected
//       },
//       performance: {
//         operationsPerSecond: this.stats.performance.operationsPerSecond,
//         totalOperationsLifetime: this.stats.operations.total
//       }
//     };
//   }

//   // Reset stats
//   resetStats() {
//     const oldStats = { ...this.stats };

//     this.stats = {
//       operations: {
//         total: 0,
//         successful: 0,
//         failed: 0,
//         get: 0,
//         set: 0,
//         del: 0,
//         ping: 0,
//         other: 0
//       },
//       timing: {
//         totalResponseTime: 0,
//         averageResponseTime: 0,
//         minResponseTime: Infinity,
//         maxResponseTime: 0,
//         lastOperationTime: null
//       },
//       connection: {
//         totalConnections: 0,
//         totalDisconnections: 0,
//         totalReconnections: 0,
//         totalErrors: 0,
//         lastConnectedAt: this.stats.connection.lastConnectedAt, // Keep current connection time
//         lastDisconnectedAt: null,
//         connectionUptime: 0
//       },
//       performance: {
//         operationsPerSecond: 0,
//         lastResetTime: Date.now(),
//         operationTimestamps: []
//       }
//     };

//     logger.info('Redis stats reset', { 
//       previousStats: oldStats.operations,
//       resetAt: new Date().toISOString()
//     });

//     return oldStats;
//   }

//   formatUptime(milliseconds) {
//     const seconds = Math.floor(milliseconds / 1000);
//     const minutes = Math.floor(seconds / 60);
//     const hours = Math.floor(minutes / 60);
//     const days = Math.floor(hours / 24);

//     if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
//     if (hours > 0) return `${hours}h ${minutes % 60}m`;
//     if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
//     return `${seconds}s`;
//   }

//   async disconnect() {
//     try {
//       if (this.client) {
//         this.isConnected = false;
//         this.stats.connection.totalDisconnections++;
//         this.stats.connection.lastDisconnectedAt = Date.now();
//         await this.client.disconnect();
//         this.client = null;
//         this.connectionPromise = null;
//         logger.info('✅ Redis disconnected gracefully');
//       }
//     } catch (error) {
//       this.stats.connection.totalErrors++;
//       logger.error('❌ Error during Redis disconnect', { error: error.message });
//     }
//   }

//   // Enhanced Redis operations with stats tracking
//   async set(key, value, ttl = null) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       let result;
//       if (ttl) {
//         result = await client.setex(key, ttl, JSON.stringify(value));
//       } else {
//         result = await client.set(key, JSON.stringify(value));
//       }
//       this.trackOperation('set', startTime, true);
//       return result;
//     } catch (error) {
//       this.trackOperation('set', startTime, false);
//       logger.error('Redis SET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async get(key) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       const value = await client.get(key);
//       this.trackOperation('get', startTime, true);
//       return value ? JSON.parse(value) : null;
//     } catch (error) {
//       this.trackOperation('get', startTime, false);
//       logger.error('Redis GET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async del(key) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       const result = await client.del(key);
//       this.trackOperation('del', startTime, true);
//       return result;
//     } catch (error) {
//       this.trackOperation('del', startTime, false);
//       logger.error('Redis DEL failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   // Utility methods remain the same
//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human:')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human:')) {
//         memory.peak = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     const connLine = lines.find(line => line.startsWith('connected_clients:'));
//     return connLine ? parseInt(connLine.split(':')[1]) : 0;
//   }

//   parseUptimeInfo(info) {
//     const lines = info.split('\r\n');
//     const uptimeLine = lines.find(line => line.startsWith('uptime_in_seconds:'));
//     if (uptimeLine) {
//       const seconds = parseInt(uptimeLine.split(':')[1]);
//       return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm';
//     }
//     return 'unknown';
//   }
// }

// const redisManager = new RedisManager();

// export { RedisManager, redisManager };
// export async function initRedis() {
//   return await redisManager.initialize();
// }
// export function getRedis() {
//   return redisManager.getClient();
// }
// export function getRedisSafe() {
//   return redisManager.getClientSafe();
// }
// export async function redisHealthCheck() {
//   return await redisManager.healthCheck();
// }
// export async function disconnectRedis() {
//   return await redisManager.disconnect();
// }
// // New stats functions
// export function getRedisStats() {
//   return redisManager.getStats();
// }
// export function resetRedisStats() {
//   return redisManager.resetStats();
// }
// export const redis = redisManager;


// import Redis from 'ioredis';
// import logger from '../utils/logger.util.js';

// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//     this.connectionPromise = null;

//     // Stats tracking
//     this.stats = {
//       operations: {
//         total: 0,
//         successful: 0,
//         failed: 0,
//         get: 0,
//         set: 0,
//         del: 0,
//         ping: 0,
//         other: 0
//       },
//       timing: {
//         totalResponseTime: 0,
//         averageResponseTime: 0,
//         minResponseTime: Infinity,
//         maxResponseTime: 0,
//         lastOperationTime: null
//       },
//       connection: {
//         totalConnections: 0,
//         totalDisconnections: 0,
//         totalReconnections: 0,
//         totalErrors: 0,
//         lastConnectedAt: null,
//         lastDisconnectedAt: null,
//         connectionUptime: 0
//       },
//       performance: {
//         operationsPerSecond: 0,
//         lastResetTime: Date.now(),
//         operationTimestamps: []
//       }
//     };
//   }

//   // Track operation stats
//   trackOperation(operation, startTime, success = true) {
//     const endTime = Date.now();
//     const responseTime = endTime - startTime;

//     this.stats.operations.total++;
//     this.stats.operations[operation] = (this.stats.operations[operation] || 0) + 1;

//     if (success) {
//       this.stats.operations.successful++;
//     } else {
//       this.stats.operations.failed++;
//     }

//     // Timing stats
//     this.stats.timing.totalResponseTime += responseTime;
//     this.stats.timing.averageResponseTime = this.stats.timing.totalResponseTime / this.stats.operations.total;
//     this.stats.timing.minResponseTime = Math.min(this.stats.timing.minResponseTime, responseTime);
//     this.stats.timing.maxResponseTime = Math.max(this.stats.timing.maxResponseTime, responseTime);
//     this.stats.timing.lastOperationTime = endTime;

//     // Performance tracking
//     this.stats.performance.operationTimestamps.push(endTime);
//     this.calculateOpsPerSecond();

//     // Keep only last 100 timestamps for performance calculation
//     if (this.stats.performance.operationTimestamps.length > 100) {
//       this.stats.performance.operationTimestamps = this.stats.performance.operationTimestamps.slice(-100);
//     }
//   }

//   calculateOpsPerSecond() {
//     const now = Date.now();
//     const oneSecondAgo = now - 1000;
//     const recentOps = this.stats.performance.operationTimestamps.filter(timestamp => timestamp > oneSecondAgo);
//     this.stats.performance.operationsPerSecond = recentOps.length;
//   }

//   // Single Redis instance configuration (NO CLUSTER)
//   getRedisConfig() {
//     const host = process.env.REDIS_HOST || '127.0.0.1';
//     const port = this.validatePort(process.env.REDIS_PORT);
//     const password = process.env.REDIS_PASSWORD || null; // Changed: no default password

//     // Debug logging
//     console.log('🔍 Redis Config Debug:', {
//       host,
//       port,
//       password: password ? '***SET***' : 'NO_PASSWORD',
//       env: {
//         REDIS_HOST: process.env.REDIS_HOST || 'undefined',
//         REDIS_PORT: process.env.REDIS_PORT || 'undefined',
//         REDIS_PASSWORD: process.env.REDIS_PASSWORD ? '***SET***' : 'undefined'
//       }
//     });

//     logger.info('Redis configuration (single instance)', {
//       host,
//       port,
//       hasPassword: !!password
//     });

//     return { host, port, password };
//   }

//   validatePort(portEnv) {
//     const defaultPort = 6379; // Standard Redis port, not cluster port

//     if (portEnv === undefined || portEnv === null || portEnv === '') {
//       logger.info(`Using default Redis port: ${defaultPort}`);
//       return defaultPort;
//     }

//     const port = parseInt(portEnv, 10);

//     if (isNaN(port)) {
//       logger.error(`Invalid REDIS_PORT "${portEnv}" - not a number. Using default: ${defaultPort}`);
//       return defaultPort;
//     }

//     if (port < 1 || port > 65535) {
//       logger.error(`Invalid REDIS_PORT "${portEnv}" - out of range. Using default: ${defaultPort}`);
//       return defaultPort;
//     }

//     return port;
//   }

//   async initialize() {
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._connectToRedis();
//     return this.connectionPromise;
//   }

//   async _connectToRedis() {
//     try {
//       const { host, port, password } = this.getRedisConfig();

//       // SINGLE REDIS INSTANCE CONFIG - NO CLUSTER
//       const redisConfig = {
//         host,
//         port,
//         db: 0,
//         keyPrefix: 'auth:',
//         connectionName: 'auth-service',
//         connectTimeout: 10000,
//         commandTimeout: 5000,
//         lazyConnect: false, // Changed: immediate connection attempt
//         maxRetriesPerRequest: 3,
//         family: 4,
//         keepAlive: true,

//         // Single instance optimizations
//         enableReadyCheck: true,
//         enableOfflineQueue: false,

//         // Simple retry strategy for single instance
//         retryStrategy: (times) => {
//           if (times > 10) {
//             logger.error('Redis retry limit exceeded');
//             return null; // Stop retrying
//           }

//           const delay = Math.min(times * 200, 2000);
//           logger.info(`🔄 Redis retry attempt ${times}, delay: ${delay}ms`);
//           return delay;
//         },

//         // Reconnection for single instance
//         reconnectOnError: (err) => {
//           const targetErrors = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET'];
//           const shouldReconnect = targetErrors.some(error =>
//             err.message.includes(error)
//           );

//           if (shouldReconnect) {
//             logger.warn('🔄 Reconnecting due to error:', err.message);
//           }

//           return shouldReconnect;
//         }
//       };

//       // Add password only if it exists
//       if (password) {
//         redisConfig.password = password;
//       }

//       console.log('🚀 Attempting Redis connection with config:', {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         hasPassword: !!redisConfig.password,
//         db: redisConfig.db
//       });

//       // Clean up existing connection
//       if (this.client) {
//         await this.disconnect();
//       }

//       // Create single Redis instance (NOT cluster)
//       this.client = new Redis(redisConfig);
//       this.setupEventHandlers();

//       // Test connection with ping
//       logger.info('🏓 Testing Redis connection with ping...');
//       const pingResult = await this.client.ping();
//       logger.info('🏓 Redis ping result:', pingResult);

//       this.isConnected = true;
//       this.retryAttempts = 0;
//       this.stats.connection.totalConnections++;
//       this.stats.connection.lastConnectedAt = Date.now();

//       logger.info('✅ Redis connected successfully (single instance)', {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         status: 'connected',
//         pingResult
//       });

//       return this.client;

//     } catch (error) {
//       this.stats.connection.totalErrors++;

//       // Enhanced error logging
//       console.error('❌ Redis connection failed - Detailed Error:', {
//         message: error.message,
//         code: error.code,
//         errno: error.errno,
//         syscall: error.syscall,
//         address: error.address,
//         port: error.port,
//         stack: error.stack
//       });

//       logger.error('❌ Redis connection failed', {
//         error: error.message,
//         code: error.code,
//         attempt: this.retryAttempts + 1
//       });

//       this.isConnected = false;
//       this.connectionPromise = null;

//       // Check for specific connection refused error
//       if (error.code === 'ECONNREFUSED') {
//         logger.error('🚫 Connection refused - Redis server might not be running on 127.0.0.1:6379');
//         logger.info('💡 Try running: redis-server or sudo systemctl start redis');
//       }

//       if (this.retryAttempts < this.maxRetries) {
//         this.retryAttempts++;
//         logger.info(`Retrying Redis connection in 3 seconds... (${this.retryAttempts}/${this.maxRetries})`);
//         await new Promise(resolve => setTimeout(resolve, 3000));
//         return this._connectToRedis();
//       }

//       throw new Error(`Redis connection failed after ${this.maxRetries} attempts: ${error.message}`);
//     }
//   }

//   setupEventHandlers() {
//     this.client.on('connect', () => {
//       logger.info('✅ Redis: Connected to single instance');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//       this.stats.connection.lastConnectedAt = Date.now();
//     });

//     this.client.on('ready', () => {
//       logger.info('🎯 Redis: Ready to accept commands');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       console.error('❌ Redis Event Error:', {
//         message: error.message,
//         code: error.code,
//         errno: error.errno,
//         syscall: error.syscall
//       });

//       logger.error('❌ Redis Error', {
//         error: error.message,
//         code: error.code
//       });
//       this.isConnected = false;
//       this.stats.connection.totalErrors++;
//     });

//     this.client.on('close', () => {
//       logger.warn('🔌 Redis: Connection closed');
//       this.isConnected = false;
//       this.stats.connection.totalDisconnections++;
//       this.stats.connection.lastDisconnectedAt = Date.now();
//     });

//     this.client.on('reconnecting', (delay) => {
//       this.retryAttempts++;
//       this.stats.connection.totalReconnections++;
//       logger.info('🔄 Redis: Reconnecting...', {
//         attempt: this.retryAttempts,
//         delay: `${delay}ms`
//       });
//     });

//     this.client.on('end', () => {
//       logger.warn('🔚 Redis: Connection ended');
//       this.isConnected = false;
//       this.connectionPromise = null;
//     });
//   }

//   getClient() {
//     if (!this.isConnected || !this.client) {
//       throw new Error('Redis not connected. Call initialize() first.');
//     }
//     return this.client;
//   }

//   getClientSafe() {
//     if (!this.isConnected || !this.client) {
//       logger.warn('Redis not available, returning null');
//       return null;
//     }
//     return this.client;
//   }

//   // Enhanced health check with stats
//   async healthCheck() {
//     const startTime = Date.now();

//     try {
//       if (!this.client) {
//         return { status: 'unhealthy', error: 'Client not initialized' };
//       }

//       const ping = await this.client.ping();
//       const pingTime = Date.now() - startTime;
//       this.trackOperation('ping', startTime, true);

//       const info = await this.client.info();
//       const memory = await this.client.info('memory');

//       // Calculate connection uptime
//       const uptime = this.stats.connection.lastConnectedAt
//         ? Date.now() - this.stats.connection.lastConnectedAt
//         : 0;

//       return {
//         status: 'healthy',
//         ping: ping === 'PONG',
//         pingTime: `${pingTime}ms`,
//         connected: this.isConnected,
//         mode: 'standalone', // Not cluster
//         memory: this.parseMemoryInfo(memory),
//         connections: this.parseConnectionInfo(info),
//         uptime: this.parseUptimeInfo(info),
//         connectionUptime: this.formatUptime(uptime),
//         stats: this.getStats(),
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       this.trackOperation('ping', startTime, false);
//       logger.error('Redis health check failed', { error: error.message });
//       return {
//         status: 'unhealthy',
//         error: error.message,
//         stats: this.getStats(),
//         timestamp: new Date().toISOString()
//       };
//     }
//   }

//   // Get comprehensive stats
//   getStats() {
//     const now = Date.now();
//     const uptime = this.stats.connection.lastConnectedAt
//       ? now - this.stats.connection.lastConnectedAt
//       : 0;

//     return {
//       operations: {
//         ...this.stats.operations,
//         successRate: this.stats.operations.total > 0
//           ? ((this.stats.operations.successful / this.stats.operations.total) * 100).toFixed(2) + '%'
//           : '0%',
//         errorRate: this.stats.operations.total > 0
//           ? ((this.stats.operations.failed / this.stats.operations.total) * 100).toFixed(2) + '%'
//           : '0%'
//       },
//       timing: {
//         ...this.stats.timing,
//         averageResponseTime: this.stats.timing.averageResponseTime.toFixed(2) + 'ms',
//         minResponseTime: this.stats.timing.minResponseTime === Infinity ? 'N/A' : this.stats.timing.minResponseTime + 'ms',
//         maxResponseTime: this.stats.timing.maxResponseTime + 'ms'
//       },
//       connection: {
//         ...this.stats.connection,
//         uptime: this.formatUptime(uptime),
//         isConnected: this.isConnected
//       },
//       performance: {
//         operationsPerSecond: this.stats.performance.operationsPerSecond,
//         totalOperationsLifetime: this.stats.operations.total
//       }
//     };
//   }

//   // Reset stats
//   resetStats() {
//     const oldStats = { ...this.stats };

//     this.stats = {
//       operations: {
//         total: 0,
//         successful: 0,
//         failed: 0,
//         get: 0,
//         set: 0,
//         del: 0,
//         ping: 0,
//         other: 0
//       },
//       timing: {
//         totalResponseTime: 0,
//         averageResponseTime: 0,
//         minResponseTime: Infinity,
//         maxResponseTime: 0,
//         lastOperationTime: null
//       },
//       connection: {
//         totalConnections: 0,
//         totalDisconnections: 0,
//         totalReconnections: 0,
//         totalErrors: 0,
//         lastConnectedAt: this.stats.connection.lastConnectedAt, // Keep current connection time
//         lastDisconnectedAt: null,
//         connectionUptime: 0
//       },
//       performance: {
//         operationsPerSecond: 0,
//         lastResetTime: Date.now(),
//         operationTimestamps: []
//       }
//     };

//     logger.info('Redis stats reset', {
//       previousStats: oldStats.operations,
//       resetAt: new Date().toISOString()
//     });

//     return oldStats;
//   }

//   formatUptime(milliseconds) {
//     const seconds = Math.floor(milliseconds / 1000);
//     const minutes = Math.floor(seconds / 60);
//     const hours = Math.floor(minutes / 60);
//     const days = Math.floor(hours / 24);

//     if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
//     if (hours > 0) return `${hours}h ${minutes % 60}m`;
//     if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
//     return `${seconds}s`;
//   }

//   async disconnect() {
//     try {
//       if (this.client) {
//         this.isConnected = false;
//         this.stats.connection.totalDisconnections++;
//         this.stats.connection.lastDisconnectedAt = Date.now();
//         await this.client.disconnect();
//         this.client = null;
//         this.connectionPromise = null;
//         logger.info('✅ Redis disconnected gracefully');
//       }
//     } catch (error) {
//       this.stats.connection.totalErrors++;
//       logger.error('❌ Error during Redis disconnect', { error: error.message });
//     }
//   }

//   // Enhanced Redis operations with stats tracking
//   async set(key, value, ttl = null) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       let result;
//       if (ttl) {
//         result = await client.setex(key, ttl, JSON.stringify(value));
//       } else {
//         result = await client.set(key, JSON.stringify(value));
//       }
//       this.trackOperation('set', startTime, true);
//       return result;
//     } catch (error) {
//       this.trackOperation('set', startTime, false);
//       logger.error('Redis SET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async get(key) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       const value = await client.get(key);
//       this.trackOperation('get', startTime, true);
//       return value ? JSON.parse(value) : null;
//     } catch (error) {
//       this.trackOperation('get', startTime, false);
//       logger.error('Redis GET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async del(key) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       const result = await client.del(key);
//       this.trackOperation('del', startTime, true);
//       return result;
//     } catch (error) {
//       this.trackOperation('del', startTime, false);
//       logger.error('Redis DEL failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   // Utility methods remain the same
//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human:')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human:')) {
//         memory.peak = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     const connLine = lines.find(line => line.startsWith('connected_clients:'));
//     return connLine ? parseInt(connLine.split(':')[1]) : 0;
//   }

//   parseUptimeInfo(info) {
//     const lines = info.split('\r\n');
//     const uptimeLine = lines.find(line => line.startsWith('uptime_in_seconds:'));
//     if (uptimeLine) {
//       const seconds = parseInt(uptimeLine.split(':')[1]);
//       return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm';
//     }
//     return 'unknown';
//   }
// }

// const redisManager = new RedisManager();

// export { RedisManager, redisManager };
// export async function initRedis() {
//   return await redisManager.initialize();
// }
// export function getRedis() {
//   return redisManager.getClient();
// }
// export function getRedisSafe() {
//   return redisManager.getClientSafe();
// }
// export async function redisHealthCheck() {
//   return await redisManager.healthCheck();
// }
// export async function disconnectRedis() {
//   return await redisManager.disconnect();
// }
// // New stats functions
// export function getRedisStats() {
//   return redisManager.getStats();
// }
// export function resetRedisStats() {
//   return redisManager.resetStats();
// }
// export const redis = redisManager;


// import Redis from 'ioredis';
// import logger from '../utils/logger.util.js';

// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.retryAttempts = 0;
//     this.maxRetries = 5;
//     this.connectionPromise = null;

//     // Stats tracking
//     this.stats = {
//       operations: {
//         total: 0,
//         successful: 0,
//         failed: 0,
//         get: 0,
//         set: 0,
//         del: 0,
//         ping: 0,
//         other: 0
//       },
//       timing: {
//         totalResponseTime: 0,
//         averageResponseTime: 0,
//         minResponseTime: Infinity,
//         maxResponseTime: 0,
//         lastOperationTime: null
//       },
//       connection: {
//         totalConnections: 0,
//         totalDisconnections: 0,
//         totalReconnections: 0,
//         totalErrors: 0,
//         lastConnectedAt: null,
//         lastDisconnectedAt: null,
//         connectionUptime: 0
//       },
//       performance: {
//         operationsPerSecond: 0,
//         lastResetTime: Date.now(),
//         operationTimestamps: []
//       }
//     };
//   }

//   // Track operation stats
//   trackOperation(operation, startTime, success = true) {
//     const endTime = Date.now();
//     const responseTime = endTime - startTime;

//     this.stats.operations.total++;
//     this.stats.operations[operation] = (this.stats.operations[operation] || 0) + 1;

//     if (success) {
//       this.stats.operations.successful++;
//     } else {
//       this.stats.operations.failed++;
//     }

//     // Timing stats
//     this.stats.timing.totalResponseTime += responseTime;
//     this.stats.timing.averageResponseTime = this.stats.timing.totalResponseTime / this.stats.operations.total;
//     this.stats.timing.minResponseTime = Math.min(this.stats.timing.minResponseTime, responseTime);
//     this.stats.timing.maxResponseTime = Math.max(this.stats.timing.maxResponseTime, responseTime);
//     this.stats.timing.lastOperationTime = endTime;

//     // Performance tracking
//     this.stats.performance.operationTimestamps.push(endTime);
//     this.calculateOpsPerSecond();

//     // Keep only last 100 timestamps for performance calculation
//     if (this.stats.performance.operationTimestamps.length > 100) {
//       this.stats.performance.operationTimestamps = this.stats.performance.operationTimestamps.slice(-100);
//     }
//   }

//   calculateOpsPerSecond() {
//     const now = Date.now();
//     const oneSecondAgo = now - 1000;
//     const recentOps = this.stats.performance.operationTimestamps.filter(timestamp => timestamp > oneSecondAgo);
//     this.stats.performance.operationsPerSecond = recentOps.length;
//   }

//   // Single Redis instance configuration (NO CLUSTER)
//   getRedisConfig() {
//     const host = process.env.REDIS_HOST || '127.0.0.1';
//     const port = this.validatePort(process.env.REDIS_PORT);
    
//     // IMPORTANT FIX: Don't use password if not explicitly set
//     let password = process.env.REDIS_PASSWORD;
    
//     // If password is empty string, null, or undefined, don't use it
//     if (!password || password === '' || password === 'null' || password === 'undefined') {
//       password = undefined;
//     }

//     // Debug logging
//     console.log('🔍 Redis Config Debug:', {
//       host,
//       port,
//       password: password ? '***SET***' : 'NO_PASSWORD',
//       env: {
//         REDIS_HOST: process.env.REDIS_HOST || 'undefined',
//         REDIS_PORT: process.env.REDIS_PORT || 'undefined',
//         REDIS_PASSWORD: process.env.REDIS_PASSWORD ? '***SET***' : 'undefined'
//       }
//     });

//     logger.info('Redis configuration (single instance)', {
//       host,
//       port,
//       hasPassword: !!password
//     });

//     return { host, port, password };
//   }

//   validatePort(portEnv) {
//     const defaultPort = 6379; // Standard Redis port, not cluster port

//     if (portEnv === undefined || portEnv === null || portEnv === '') {
//       logger.info(`Using default Redis port: ${defaultPort}`);
//       return defaultPort;
//     }

//     const port = parseInt(portEnv, 10);

//     if (isNaN(port)) {
//       logger.error(`Invalid REDIS_PORT "${portEnv}" - not a number. Using default: ${defaultPort}`);
//       return defaultPort;
//     }

//     if (port < 1 || port > 65535) {
//       logger.error(`Invalid REDIS_PORT "${portEnv}" - out of range. Using default: ${defaultPort}`);
//       return defaultPort;
//     }

//     return port;
//   }

//   async initialize() {
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._connectToRedis();
//     return this.connectionPromise;
//   }

//   async _connectToRedis() {
//     try {
//       const { host, port, password } = this.getRedisConfig();

//       // SINGLE REDIS INSTANCE CONFIG - NO CLUSTER
//       const redisConfig = {
//         host,
//         port,
//         db: 0,
//         keyPrefix: 'auth:',
//         connectionName: 'auth-service',
//         connectTimeout: 10000,
//         commandTimeout: 5000,
//         lazyConnect: true, // FIX: Changed back to true for controlled connection
//         maxRetriesPerRequest: 3,
//         family: 4,
//         keepAlive: true,

//         // Single instance optimizations
//         enableReadyCheck: true,
//         enableOfflineQueue: true, // FIX: Changed to true for better handling

//         // Simple retry strategy for single instance
//         retryStrategy: (times) => {
//           if (times > 10) {
//             logger.error('Redis retry limit exceeded');
//             return null; // Stop retrying
//           }

//           const delay = Math.min(times * 200, 2000);
//           logger.info(`🔄 Redis retry attempt ${times}, delay: ${delay}ms`);
//           return delay;
//         },

//         // Reconnection for single instance
//         reconnectOnError: (err) => {
//           const targetErrors = ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', 'NOAUTH'];
//           const shouldReconnect = targetErrors.some(error =>
//             err.message.includes(error)
//           );

//           if (shouldReconnect) {
//             logger.warn('🔄 Reconnecting due to error:', err.message);
//           }

//           return shouldReconnect;
//         }
//       };

//       // FIX: Only add password if it actually exists
//       if (password && password !== undefined) {
//         redisConfig.password = password;
//       }

//       console.log('🚀 Attempting Redis connection with config:', {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         hasPassword: !!redisConfig.password,
//         db: redisConfig.db
//       });

//       // Clean up existing connection
//       if (this.client) {
//         await this.disconnect();
//       }

//       // Create single Redis instance (NOT cluster)
//       this.client = new Redis(redisConfig);
      
//       // Setup event handlers before connecting
//       this.setupEventHandlers();

//       // FIX: Connect manually since lazyConnect is true
//       await this.client.connect();

//       // Test connection with ping
//       logger.info('🏓 Testing Redis connection with ping...');
//       const pingResult = await this.client.ping();
//       logger.info('🏓 Redis ping result:', pingResult);

//       this.isConnected = true;
//       this.retryAttempts = 0;
//       this.stats.connection.totalConnections++;
//       this.stats.connection.lastConnectedAt = Date.now();

//       logger.info('✅ Redis connected successfully (single instance)', {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         status: 'connected',
//         pingResult
//       });

//       return this.client;

//     } catch (error) {
//       this.stats.connection.totalErrors++;

//       // Enhanced error logging
//       console.error('❌ Redis connection failed - Detailed Error:', {
//         message: error.message,
//         code: error.code,
//         errno: error.errno,
//         syscall: error.syscall,
//         address: error.address,
//         port: error.port,
//         stack: error.stack
//       });

//       logger.error('❌ Redis connection failed', {
//         error: error.message,
//         code: error.code,
//         attempt: this.retryAttempts + 1
//       });

//       this.isConnected = false;
//       this.connectionPromise = null;

//       // Check for specific errors
//       if (error.message && error.message.includes('NOAUTH')) {
//         logger.error('🔐 Authentication required but no valid password provided');
//         logger.info('💡 Either provide correct password in REDIS_PASSWORD env var or disable Redis authentication');
//       } else if (error.message && error.message.includes('WRONGPASS')) {
//         logger.error('🔐 Invalid password provided');
//         logger.info('💡 Check your REDIS_PASSWORD env var or disable Redis authentication');
//       } else if (error.code === 'ECONNREFUSED') {
//         logger.error('🚫 Connection refused - Redis server might not be running');
//         logger.info('💡 Try running: redis-server or sudo systemctl start redis');
//       }

//       if (this.retryAttempts < this.maxRetries) {
//         this.retryAttempts++;
//         logger.info(`Retrying Redis connection in 3 seconds... (${this.retryAttempts}/${this.maxRetries})`);
//         await new Promise(resolve => setTimeout(resolve, 3000));
//         return this._connectToRedis();
//       }

//       throw new Error(`Redis connection failed after ${this.maxRetries} attempts: ${error.message}`);
//     }
//   }

//   setupEventHandlers() {
//     this.client.on('connect', () => {
//       logger.info('✅ Redis: Connected to single instance');
//       this.isConnected = true;
//       this.retryAttempts = 0;
//       this.stats.connection.lastConnectedAt = Date.now();
//     });

//     this.client.on('ready', () => {
//       logger.info('🎯 Redis: Ready to accept commands');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       console.error('❌ Redis Event Error:', {
//         message: error.message,
//         code: error.code,
//         errno: error.errno,
//         syscall: error.syscall
//       });

//       // Don't mark as disconnected on auth errors during initial connection
//       if (!error.message.includes('NOAUTH') && !error.message.includes('WRONGPASS')) {
//         this.isConnected = false;
//       }
      
//       logger.error('❌ Redis Error', {
//         error: error.message,
//         code: error.code
//       });
      
//       this.stats.connection.totalErrors++;
//     });

//     this.client.on('close', () => {
//       logger.warn('🔌 Redis: Connection closed');
//       this.isConnected = false;
//       this.stats.connection.totalDisconnections++;
//       this.stats.connection.lastDisconnectedAt = Date.now();
//     });

//     this.client.on('reconnecting', (delay) => {
//       this.retryAttempts++;
//       this.stats.connection.totalReconnections++;
//       logger.info('🔄 Redis: Reconnecting...', {
//         attempt: this.retryAttempts,
//         delay: `${delay}ms`
//       });
//     });

//     this.client.on('end', () => {
//       logger.warn('🔚 Redis: Connection ended');
//       this.isConnected = false;
//       this.connectionPromise = null;
//     });
//   }

//   getClient() {
//     if (!this.isConnected || !this.client) {
//       throw new Error('Redis not connected. Call initialize() first.');
//     }
//     return this.client;
//   }

//   getClientSafe() {
//     if (!this.isConnected || !this.client) {
//       logger.warn('Redis not available, returning null');
//       return null;
//     }
//     return this.client;
//   }

//   // Enhanced health check with stats
//   async healthCheck() {
//     const startTime = Date.now();

//     try {
//       if (!this.client) {
//         return { status: 'unhealthy', error: 'Client not initialized' };
//       }

//       const ping = await this.client.ping();
//       const pingTime = Date.now() - startTime;
//       this.trackOperation('ping', startTime, true);

//       const info = await this.client.info();
//       const memory = await this.client.info('memory');

//       // Calculate connection uptime
//       const uptime = this.stats.connection.lastConnectedAt
//         ? Date.now() - this.stats.connection.lastConnectedAt
//         : 0;

//       return {
//         status: 'healthy',
//         ping: ping === 'PONG',
//         pingTime: `${pingTime}ms`,
//         connected: this.isConnected,
//         mode: 'standalone', // Not cluster
//         memory: this.parseMemoryInfo(memory),
//         connections: this.parseConnectionInfo(info),
//         uptime: this.parseUptimeInfo(info),
//         connectionUptime: this.formatUptime(uptime),
//         stats: this.getStats(),
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       this.trackOperation('ping', startTime, false);
//       logger.error('Redis health check failed', { error: error.message });
//       return {
//         status: 'unhealthy',
//         error: error.message,
//         stats: this.getStats(),
//         timestamp: new Date().toISOString()
//       };
//     }
//   }

//   // Get comprehensive stats
//   getStats() {
//     const now = Date.now();
//     const uptime = this.stats.connection.lastConnectedAt
//       ? now - this.stats.connection.lastConnectedAt
//       : 0;

//     return {
//       operations: {
//         ...this.stats.operations,
//         successRate: this.stats.operations.total > 0
//           ? ((this.stats.operations.successful / this.stats.operations.total) * 100).toFixed(2) + '%'
//           : '0%',
//         errorRate: this.stats.operations.total > 0
//           ? ((this.stats.operations.failed / this.stats.operations.total) * 100).toFixed(2) + '%'
//           : '0%'
//       },
//       timing: {
//         ...this.stats.timing,
//         averageResponseTime: this.stats.timing.averageResponseTime.toFixed(2) + 'ms',
//         minResponseTime: this.stats.timing.minResponseTime === Infinity ? 'N/A' : this.stats.timing.minResponseTime + 'ms',
//         maxResponseTime: this.stats.timing.maxResponseTime + 'ms'
//       },
//       connection: {
//         ...this.stats.connection,
//         uptime: this.formatUptime(uptime),
//         isConnected: this.isConnected
//       },
//       performance: {
//         operationsPerSecond: this.stats.performance.operationsPerSecond,
//         totalOperationsLifetime: this.stats.operations.total
//       }
//     };
//   }

//   // Reset stats
//   resetStats() {
//     const oldStats = { ...this.stats };

//     this.stats = {
//       operations: {
//         total: 0,
//         successful: 0,
//         failed: 0,
//         get: 0,
//         set: 0,
//         del: 0,
//         ping: 0,
//         other: 0
//       },
//       timing: {
//         totalResponseTime: 0,
//         averageResponseTime: 0,
//         minResponseTime: Infinity,
//         maxResponseTime: 0,
//         lastOperationTime: null
//       },
//       connection: {
//         totalConnections: 0,
//         totalDisconnections: 0,
//         totalReconnections: 0,
//         totalErrors: 0,
//         lastConnectedAt: this.stats.connection.lastConnectedAt, // Keep current connection time
//         lastDisconnectedAt: null,
//         connectionUptime: 0
//       },
//       performance: {
//         operationsPerSecond: 0,
//         lastResetTime: Date.now(),
//         operationTimestamps: []
//       }
//     };

//     logger.info('Redis stats reset', {
//       previousStats: oldStats.operations,
//       resetAt: new Date().toISOString()
//     });

//     return oldStats;
//   }

//   formatUptime(milliseconds) {
//     const seconds = Math.floor(milliseconds / 1000);
//     const minutes = Math.floor(seconds / 60);
//     const hours = Math.floor(minutes / 60);
//     const days = Math.floor(hours / 24);

//     if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
//     if (hours > 0) return `${hours}h ${minutes % 60}m`;
//     if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
//     return `${seconds}s`;
//   }

//   async disconnect() {
//     try {
//       if (this.client) {
//         this.isConnected = false;
//         this.stats.connection.totalDisconnections++;
//         this.stats.connection.lastDisconnectedAt = Date.now();
//         await this.client.disconnect();
//         this.client = null;
//         this.connectionPromise = null;
//         logger.info('✅ Redis disconnected gracefully');
//       }
//     } catch (error) {
//       this.stats.connection.totalErrors++;
//       logger.error('❌ Error during Redis disconnect', { error: error.message });
//     }
//   }

//   // Enhanced Redis operations with stats tracking
//   async set(key, value, ttl = null) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       let result;
//       if (ttl) {
//         result = await client.setex(key, ttl, JSON.stringify(value));
//       } else {
//         result = await client.set(key, JSON.stringify(value));
//       }
//       this.trackOperation('set', startTime, true);
//       return result;
//     } catch (error) {
//       this.trackOperation('set', startTime, false);
//       logger.error('Redis SET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async get(key) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       const value = await client.get(key);
//       this.trackOperation('get', startTime, true);
//       return value ? JSON.parse(value) : null;
//     } catch (error) {
//       this.trackOperation('get', startTime, false);
//       logger.error('Redis GET failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   async del(key) {
//     const startTime = Date.now();
//     try {
//       const client = this.getClient();
//       const result = await client.del(key);
//       this.trackOperation('del', startTime, true);
//       return result;
//     } catch (error) {
//       this.trackOperation('del', startTime, false);
//       logger.error('Redis DEL failed', { key, error: error.message });
//       throw error;
//     }
//   }

//   // Utility methods remain the same
//   parseMemoryInfo(memoryInfo) {
//     const lines = memoryInfo.split('\r\n');
//     const memory = {};

//     lines.forEach(line => {
//       if (line.includes('used_memory_human:')) {
//         memory.used = line.split(':')[1];
//       }
//       if (line.includes('used_memory_peak_human:')) {
//         memory.peak = line.split(':')[1];
//       }
//     });

//     return memory;
//   }

//   parseConnectionInfo(info) {
//     const lines = info.split('\r\n');
//     const connLine = lines.find(line => line.startsWith('connected_clients:'));
//     return connLine ? parseInt(connLine.split(':')[1]) : 0;
//   }

//   parseUptimeInfo(info) {
//     const lines = info.split('\r\n');
//     const uptimeLine = lines.find(line => line.startsWith('uptime_in_seconds:'));
//     if (uptimeLine) {
//       const seconds = parseInt(uptimeLine.split(':')[1]);
//       return Math.floor(seconds / 3600) + 'h ' + Math.floor((seconds % 3600) / 60) + 'm';
//     }
//     return 'unknown';
//   }
// }

// const redisManager = new RedisManager();

// export { RedisManager, redisManager };
// export async function initRedis() {
//   return await redisManager.initialize();
// }
// export function getRedis() {
//   return redisManager.getClient();
// }
// export function getRedisSafe() {
//   return redisManager.getClientSafe();
// }
// export async function redisHealthCheck() {
//   return await redisManager.healthCheck();
// }
// export async function disconnectRedis() {
//   return await redisManager.disconnect();
// }
// // New stats functions
// export function getRedisStats() {
//   return redisManager.getStats();
// }
// export function resetRedisStats() {
//   return redisManager.resetStats();
// }
// export const redis = redisManager;