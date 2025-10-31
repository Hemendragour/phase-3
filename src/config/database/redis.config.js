
// import { cleanEnv, str, port, bool, num } from 'envalid';
// import Redis from 'ioredis';

// // Environment validation
// const env = cleanEnv(process.env, {
//   // Redis connection
//   REDIS_HOST: str({
//     default: '127.0.0.1',
//     desc: 'Redis server host'
//   }),
//   REDIS_PORT: port({
//     default: 6379,  // Standard Redis port
//     desc: 'Redis server port'
//   }),
//   REDIS_PASSWORD: str({
//     default: '',
//     desc: 'Redis authentication password (optional)'
//   }),

//   // Performance settings
//   REDIS_CONNECTION_TIMEOUT: num({
//     default: 10000,
//     desc: 'Redis connection timeout in ms'
//   }),
//   REDIS_COMMAND_TIMEOUT: num({
//     default: 5000,
//     desc: 'Redis command timeout in ms'
//   }),
//   REDIS_MAX_RETRIES: num({
//     default: 5,
//     desc: 'Maximum retry attempts'
//   }),

//   // Environment
//   NODE_ENV: str({
//     choices: ['development', 'production', 'test'],
//     default: 'development'
//   }),

//   // Cache settings
//   REDIS_KEY_PREFIX: str({
//     default: 'auth:',
//     desc: 'Redis key prefix'
//   })
// });

// // Redis configuration for single instance
// const redisConfig = {
//   host: env.REDIS_HOST,
//   port: env.REDIS_PORT,
//   password: env.REDIS_PASSWORD || undefined, // Only set if password exists

//   // Connection settings
//   connectTimeout: env.REDIS_CONNECTION_TIMEOUT,
//   commandTimeout: env.REDIS_COMMAND_TIMEOUT,
//   lazyConnect: true,
//   keepAlive: true,

//   // Retry strategy
//   maxRetriesPerRequest: env.REDIS_MAX_RETRIES,
//   retryStrategy: (times) => {
//     if (times > env.REDIS_MAX_RETRIES) {
//       console.error(`❌ Redis max retries (${env.REDIS_MAX_RETRIES}) exceeded`);
//       return null; // Stop retrying
//     }
//     const delay = Math.min(times * 100, 3000);
//     console.log(`🔄 Redis retry attempt ${times}/${env.REDIS_MAX_RETRIES}, delay: ${delay}ms`);
//     return delay;
//   },

//   // Performance optimizations
//   enableReadyCheck: true,
//   enableOfflineQueue: false,

//   // Key prefix
//   keyPrefix: env.REDIS_KEY_PREFIX,

//   // Development settings
//   showFriendlyErrorStack: env.NODE_ENV === 'development',
// };

// // Redis client manager class
// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.connectionPromise = null;
//   }

//   // Create and connect Redis client
//   async connect() {
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._createConnection();
//     return this.connectionPromise;
//   }

//   async _createConnection() {
//     try {
//       console.log('🔗 Creating Redis client...');
//       console.log(`📍 Connecting to: ${redisConfig.host}:${redisConfig.port}`);

//       this.client = new Redis(redisConfig);

//       // Setup event listeners
//       this._setupEventListeners();

//       // Wait for connection
//       await this._waitForConnection();

//       console.log('✅ Redis client connected successfully');
//       this.isConnected = true;

//       return this.client;

//     } catch (error) {
//       console.error('❌ Failed to create Redis client:', error.message);
//       this.isConnected = false;
//       throw new Error(`Redis connection failed: ${error.message}`);
//     }
//   }

//   _setupEventListeners() {
//     this.client.on('connect', () => {
//       console.log('🔌 Redis client connected');
//     });

//     this.client.on('ready', () => {
//       console.log('🎯 Redis client ready for operations');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       console.error('❌ Redis client error:', error.message);
//       this.isConnected = false;
//     });

//     this.client.on('close', () => {
//       console.log('🔌 Redis client connection closed');
//       this.isConnected = false;
//     });

//     this.client.on('reconnecting', () => {
//       console.log('🔄 Redis client reconnecting...');
//       this.isConnected = false;
//     });

//     this.client.on('end', () => {
//       console.log('🔚 Redis client connection ended');
//       this.isConnected = false;
//     });
//   }

//   async _waitForConnection() {
//     return new Promise((resolve, reject) => {
//       const timeout = setTimeout(() => {
//         reject(new Error('Redis connection timeout'));
//       }, redisConfig.connectTimeout);

//       this.client.on('ready', () => {
//         clearTimeout(timeout);
//         resolve();
//       });

//       this.client.on('error', (error) => {
//         clearTimeout(timeout);
//         reject(error);
//       });
//     });
//   }

//   // Health check
//   async healthCheck() {
//     try {
//       if (!this.client || !this.isConnected) {
//         throw new Error('Redis client not connected');
//       }

//       const start = Date.now();
//       const result = await this.client.ping();
//       const latency = Date.now() - start;

//       return {
//         status: 'healthy',
//         latency: `${latency}ms`,
//         response: result,
//         timestamp: new Date().toISOString(),
//         host: `${redisConfig.host}:${redisConfig.port}`
//       };
//     } catch (error) {
//       return {
//         status: 'unhealthy',
//         error: error.message,
//         timestamp: new Date().toISOString(),
//         host: `${redisConfig.host}:${redisConfig.port}`
//       };
//     }
//   }

//   // Get client instance
//   getClient() {
//     if (!this.client || !this.isConnected) {
//       throw new Error('Redis client not connected. Call connect() first.');
//     }
//     return this.client;
//   }

//   // Disconnect
//   async disconnect() {
//     if (this.client) {
//       console.log('🔌 Disconnecting Redis client...');
//       await this.client.quit();
//       this.client = null;
//       this.isConnected = false;
//       this.connectionPromise = null;
//     }
//   }

//   // Test operations
//   async testOperations() {
//     try {
//       const client = this.getClient();

//       // Test basic operations
//       await client.set('test:connection', 'working', 'EX', 60);
//       const value = await client.get('test:connection');

//       console.log('✅ Redis test operations successful');
//       return { success: true, testValue: value };
//     } catch (error) {
//       console.error('❌ Redis test operations failed:', error.message);
//       return { success: false, error: error.message };
//     }
//   }
// }

// // Create singleton instance
// const redisManager = new RedisManager();

// // Convenience functions
// export const createRedisClient = () => redisManager.connect();
// export const getRedisClient = () => redisManager.getClient();
// export const checkRedisHealth = () => redisManager.healthCheck();
// export const disconnectRedis = () => redisManager.disconnect();
// export const testRedisOperations = () => redisManager.testOperations();

// // Export manager and config
// export { redisManager, redisConfig };
// export default redisManager;

// // Graceful shutdown
// process.on('SIGINT', async () => {
//   console.log('🛑 Received SIGINT, closing Redis connection...');
//   await redisManager.disconnect();
//   process.exit(0);
// });

// process.on('SIGTERM', async () => {
//   console.log('🛑 Received SIGTERM, closing Redis connection...');
//   await redisManager.disconnect();
//   process.exit(0);
// });


// import { cleanEnv, str, port, bool, num } from 'envalid';
// import Redis from 'ioredis';

// // Environment validation
// const env = cleanEnv(process.env, {
//   // Redis connection
//   REDIS_HOST: str({
//     default: '127.0.0.1',
//     desc: 'Redis server host'
//   }),
//   REDIS_PORT: port({
//     default: 6379,
//     desc: 'Redis server port'
//   }),
//   REDIS_PASSWORD: str({
//     default: '',
//     desc: 'Redis authentication password (optional)'
//   }),

//   // Performance settings
//   REDIS_CONNECTION_TIMEOUT: num({
//     default: 10000,
//     desc: 'Redis connection timeout in ms'
//   }),
//   REDIS_COMMAND_TIMEOUT: num({
//     default: 5000,
//     desc: 'Redis command timeout in ms'
//   }),
//   REDIS_MAX_RETRIES: num({
//     default: 3, // Reduced from 5 to avoid excessive retries
//     desc: 'Maximum retry attempts'
//   }),

//   // Environment
//   NODE_ENV: str({
//     choices: ['development', 'production', 'test'],
//     default: 'development'
//   }),

//   // Cache settings
//   REDIS_KEY_PREFIX: str({
//     default: 'auth:',
//     desc: 'Redis key prefix'
//   })
// });

// // Redis configuration for single instance
// const redisConfig = {
//   host: env.REDIS_HOST,
//   port: env.REDIS_PORT,
//   password: env.REDIS_PASSWORD || undefined,

//   // Connection settings
//   connectTimeout: env.REDIS_CONNECTION_TIMEOUT,
//   commandTimeout: env.REDIS_COMMAND_TIMEOUT,
//   lazyConnect: true,
//   keepAlive: true,

//   // Family 4 forces IPv4 (helps with localhost issues)
//   family: 4,

//   // Retry strategy - FIXED
//   retryStrategy: (times) => {
//     if (times > env.REDIS_MAX_RETRIES) {
//       console.error(`❌ Redis max retries (${env.REDIS_MAX_RETRIES}) exceeded`);
//       return null;
//     }
//     const delay = Math.min(times * 50, 2000); // Reduced delay
//     console.log(`🔄 Redis retry attempt ${times}/${env.REDIS_MAX_RETRIES}, delay: ${delay}ms`);
//     return delay;
//   },

//   // Performance optimizations
//   enableReadyCheck: true,
//   enableOfflineQueue: false,

//   // Reduced retries per request
//   maxRetriesPerRequest: 3,

//   // Key prefix
//   keyPrefix: env.REDIS_KEY_PREFIX,

//   // Development settings
//   showFriendlyErrorStack: env.NODE_ENV === 'development',

//   // Add these for better connection handling
//   autoResubscribe: false,
//   autoResendUnfulfilledCommands: false,
// };

// // Redis client manager class
// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.connectionPromise = null;
//     this.connectionAttempts = 0;
//     this.maxConnectionAttempts = 3;
//   }

//   // Create and connect Redis client
//   async connect() {
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._createConnection();
//     return this.connectionPromise;
//   }

//   async _createConnection() {
//     this.connectionAttempts++;

//     try {
//       console.log(`🔗 Creating Redis client (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts})...`);
//       console.log(`📍 Connecting to: ${redisConfig.host}:${redisConfig.port}`);

//       // Test connection first
//       await this._testConnection();

//       this.client = new Redis(redisConfig);

//       // Setup event listeners
//       this._setupEventListeners();

//       // Wait for connection with timeout
//       await this._waitForConnection();

//       console.log('✅ Redis client connected successfully');
//       this.isConnected = true;
//       this.connectionAttempts = 0; // Reset on success

//       return this.client;

//     } catch (error) {
//       console.error(`❌ Failed to create Redis client (attempt ${this.connectionAttempts}):`, error.message);
//       this.isConnected = false;

//       // Reset connection promise on failure
//       this.connectionPromise = null;

//       if (this.connectionAttempts >= this.maxConnectionAttempts) {
//         throw new Error(`Redis connection failed after ${this.maxConnectionAttempts} attempts: ${error.message}`);
//       }

//       // Wait before retry
//       await new Promise(resolve => setTimeout(resolve, 1000));
//       return this.connect(); // Retry
//     }
//   }

//   // Test basic connection before creating client
//   async _testConnection() {
//     return new Promise((resolve, reject) => {
//       const testClient = new Redis({
//         host: redisConfig.host,
//         port: redisConfig.port,
//         password: redisConfig.password,
//         connectTimeout: 3000,
//         lazyConnect: true,
//         retryStrategy: () => null, // No retries for test
//         family: 4
//       });

//       const timeout = setTimeout(() => {
//         testClient.disconnect();
//         reject(new Error('Redis connection test timeout'));
//       }, 3000);

//       testClient.on('connect', () => {
//         clearTimeout(timeout);
//         testClient.disconnect();
//         resolve();
//       });

//       testClient.on('error', (error) => {
//         clearTimeout(timeout);
//         testClient.disconnect();
//         reject(error);
//       });

//       testClient.connect().catch(reject);
//     });
//   }

//   _setupEventListeners() {
//     this.client.on('connect', () => {
//       console.log('🔌 Redis client connected');
//     });

//     this.client.on('ready', () => {
//       console.log('🎯 Redis client ready for operations');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       console.error('❌ Redis client error:', error.message);
//       this.isConnected = false;

//       // Don't spam logs with connection refused errors
//       if (!error.message.includes('ECONNREFUSED')) {
//         console.error('Redis error details:', error);
//       }
//     });

//     this.client.on('close', () => {
//       console.log('🔌 Redis client connection closed');
//       this.isConnected = false;
//     });

//     this.client.on('reconnecting', () => {
//       console.log('🔄 Redis client reconnecting...');
//       this.isConnected = false;
//     });

//     this.client.on('end', () => {
//       console.log('🔚 Redis client connection ended');
//       this.isConnected = false;
//     });
//   }

//   async _waitForConnection() {
//     return new Promise((resolve, reject) => {
//       const timeout = setTimeout(() => {
//         reject(new Error('Redis connection timeout'));
//       }, redisConfig.connectTimeout);

//       this.client.on('ready', () => {
//         clearTimeout(timeout);
//         resolve();
//       });

//       this.client.on('error', (error) => {
//         clearTimeout(timeout);
//         reject(error);
//       });

//       // Start connection
//       this.client.connect().catch(reject);
//     });
//   }

//   // Health check with better error handling
//   async healthCheck() {
//     try {
//       if (!this.client || !this.isConnected) {
//         return {
//           status: 'disconnected',
//           error: 'Redis client not connected',
//           timestamp: new Date().toISOString(),
//           host: `${redisConfig.host}:${redisConfig.port}`
//         };
//       }

//       const start = Date.now();
//       const result = await this.client.ping();
//       const latency = Date.now() - start;

//       return {
//         status: 'healthy',
//         latency: `${latency}ms`,
//         response: result,
//         timestamp: new Date().toISOString(),
//         host: `${redisConfig.host}:${redisConfig.port}`
//       };
//     } catch (error) {
//       return {
//         status: 'unhealthy',
//         error: error.message,
//         timestamp: new Date().toISOString(),
//         host: `${redisConfig.host}:${redisConfig.port}`
//       };
//     }
//   }

//   // Get client instance with connection check
//   getClient() {
//     if (!this.client) {
//       throw new Error('Redis client not initialized. Call connect() first.');
//     }

//     if (!this.isConnected) {
//       console.warn('⚠️ Redis client not connected, attempting to reconnect...');
//       // Don't throw error, let the operation attempt and handle its own error
//     }

//     return this.client;
//   }

//   // Safe get client (returns null if not connected)
//   getClientSafe() {
//     if (!this.client || !this.isConnected) {
//       return null;
//     }
//     return this.client;
//   }

//   // Disconnect with proper cleanup
//   async disconnect() {
//     if (this.client) {
//       console.log('🔌 Disconnecting Redis client...');
//       try {
//         await this.client.quit();
//       } catch (error) {
//         console.warn('Warning during Redis disconnect:', error.message);
//       }
//       this.client = null;
//       this.isConnected = false;
//       this.connectionPromise = null;
//       this.connectionAttempts = 0;
//     }
//   }

//   // Test operations with better error handling
//   async testOperations() {
//     try {
//       const client = this.getClient();
//       if (!client) {
//         return { success: false, error: 'No Redis client available' };
//       }

//       // Test basic operations
//       const testKey = 'test:connection:' + Date.now();
//       await client.set(testKey, 'working', 'EX', 60);
//       const value = await client.get(testKey);
//       await client.del(testKey); // Cleanup

//       console.log('✅ Redis test operations successful');
//       return { success: true, testValue: value };
//     } catch (error) {
//       console.error('❌ Redis test operations failed:', error.message);
//       return { success: false, error: error.message };
//     }
//   }

//   // Force reconnect
//   async forceReconnect() {
//     console.log('🔄 Force reconnecting Redis...');
//     await this.disconnect();
//     this.connectionPromise = null;
//     return this.connect();
//   }
// }

// // Create singleton instance
// const redisManager = new RedisManager();

// // Convenience functions
// export const createRedisClient = () => redisManager.connect();
// export const getRedisClient = () => redisManager.getClient();
// export const getRedisClientSafe = () => redisManager.getClientSafe();
// export const checkRedisHealth = () => redisManager.healthCheck();
// export const disconnectRedis = () => redisManager.disconnect();
// export const testRedisOperations = () => redisManager.testOperations();
// export const forceReconnectRedis = () => redisManager.forceReconnect();

// // Export manager and config
// export { redisManager, redisConfig };
// export default redisManager;

// // Graceful shutdown with better error handling
// const gracefulShutdown = async (signal) => {
//   console.log(`🛑 Received ${signal}, closing Redis connection...`);
//   try {
//     await redisManager.disconnect();
//     console.log('✅ Redis connection closed successfully');
//   } catch (error) {
//     console.error('❌ Error during Redis shutdown:', error.message);
//   }
//   process.exit(0);
// };

// process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// // Handle uncaught exceptions
// process.on('uncaughtException', async (error) => {
//   console.error('🚨 Uncaught Exception:', error);
//   await redisManager.disconnect();
//   process.exit(1);
// });

// process.on('unhandledRejection', async (reason, promise) => {
//   console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
//   await redisManager.disconnect();
//   process.exit(1);
// });


// import { cleanEnv, str, port, bool, num } from 'envalid';
// import Redis from 'ioredis';

// // Environment validation
// const env = cleanEnv(process.env, {
//   // Redis connection
//   REDIS_HOST: str({
//     default: '127.0.0.1',
//     desc: 'Redis server host'
//   }),
//   REDIS_PORT: port({
//     default: 6379,
//     desc: 'Redis server port'
//   }),
//   REDIS_PASSWORD: str({
//     default: '',
//     desc: 'Redis authentication password (optional)'
//   }),

//   // Performance settings
//   REDIS_CONNECTION_TIMEOUT: num({
//     default: 10000,
//     desc: 'Redis connection timeout in ms'
//   }),
//   REDIS_COMMAND_TIMEOUT: num({
//     default: 5000,
//     desc: 'Redis command timeout in ms'
//   }),
//   REDIS_MAX_RETRIES: num({
//     default: 3, // Reduced from 5 to avoid excessive retries
//     desc: 'Maximum retry attempts'
//   }),

//   // Environment
//   NODE_ENV: str({
//     choices: ['development', 'production', 'test'],
//     default: 'development'
//   }),

//   // Cache settings
//   REDIS_KEY_PREFIX: str({
//     default: 'auth:',
//     desc: 'Redis key prefix'
//   })
// });

// // Redis configuration for single instance
// const redisConfig = {
//   host: env.REDIS_HOST,
//   port: env.REDIS_PORT,
//   // FIX: Only set password if it's actually provided and not empty
//   ...(env.REDIS_PASSWORD && env.REDIS_PASSWORD.trim() !== '' ? { password: env.REDIS_PASSWORD } : {}),

//   // Connection settings
//   connectTimeout: env.REDIS_CONNECTION_TIMEOUT,
//   commandTimeout: env.REDIS_COMMAND_TIMEOUT,
//   lazyConnect: true,
//   keepAlive: true,

//   // Family 4 forces IPv4 (helps with localhost issues)
//   family: 4,

//   // Retry strategy - FIXED
//   retryStrategy: (times) => {
//     if (times > env.REDIS_MAX_RETRIES) {
//       console.error(`❌ Redis max retries (${env.REDIS_MAX_RETRIES}) exceeded`);
//       return null;
//     }
//     const delay = Math.min(times * 50, 2000); // Reduced delay
//     console.log(`🔄 Redis retry attempt ${times}/${env.REDIS_MAX_RETRIES}, delay: ${delay}ms`);
//     return delay;
//   },

//   // Performance optimizations
//   enableReadyCheck: true,
//   enableOfflineQueue: true, // Changed to true for better handling

//   // Reduced retries per request
//   maxRetriesPerRequest: 3,

//   // Key prefix
//   keyPrefix: env.REDIS_KEY_PREFIX,

//   // Development settings
//   showFriendlyErrorStack: env.NODE_ENV === 'development',

//   // Add these for better connection handling
//   autoResubscribe: false,
//   autoResendUnfulfilledCommands: false,
// };

// // Redis client manager class
// class RedisManager {
//   constructor() {
//     this.client = null;
//     this.isConnected = false;
//     this.connectionPromise = null;
//     this.connectionAttempts = 0;
//     this.maxConnectionAttempts = 3;
//   }

//   // Create and connect Redis client
//   async connect() {
//     if (this.connectionPromise) {
//       return this.connectionPromise;
//     }

//     this.connectionPromise = this._createConnection();
//     return this.connectionPromise;
//   }

//   async _createConnection() {
//     this.connectionAttempts++;

//     try {
//       console.log(`🔗 Creating Redis client (attempt ${this.connectionAttempts}/${this.maxConnectionAttempts})...`);
//       console.log(`📍 Connecting to: ${redisConfig.host}:${redisConfig.port}`);
//       console.log(`🔐 Auth: ${redisConfig.password ? 'Password set' : 'No password'}`);

//       // Test connection first
//       await this._testConnection();

//       this.client = new Redis(redisConfig);

//       // Setup event listeners
//       this._setupEventListeners();

//       // Wait for connection with timeout
//       await this._waitForConnection();

//       console.log('✅ Redis client connected successfully');
//       this.isConnected = true;
//       this.connectionAttempts = 0; // Reset on success

//       return this.client;

//     } catch (error) {
//       console.error(`❌ Failed to create Redis client (attempt ${this.connectionAttempts}):`, error.message);

//       // Enhanced error logging for auth issues
//       if (error.message.includes('NOAUTH')) {
//         console.error('🔐 Redis requires authentication but no password provided');
//         console.error('💡 Set REDIS_PASSWORD in .env or disable Redis authentication');
//       } else if (error.message.includes('WRONGPASS')) {
//         console.error('🔐 Invalid Redis password');
//         console.error('💡 Check REDIS_PASSWORD in .env file');
//       } else if (error.message.includes('ECONNREFUSED')) {
//         console.error('🚫 Connection refused - Redis server not running?');
//         console.error('💡 Start Redis: redis-server');
//       }

//       this.isConnected = false;

//       // Reset connection promise on failure
//       this.connectionPromise = null;

//       if (this.connectionAttempts >= this.maxConnectionAttempts) {
//         throw new Error(`Redis connection failed after ${this.maxConnectionAttempts} attempts: ${error.message}`);
//       }

//       // Wait before retry
//       await new Promise(resolve => setTimeout(resolve, 1000));
//       return this.connect(); // Retry
//     }
//   }

//   // Test basic connection before creating client
//   async _testConnection() {
//     return new Promise((resolve, reject) => {
//       const testConfig = {
//         host: redisConfig.host,
//         port: redisConfig.port,
//         ...(redisConfig.password ? { password: redisConfig.password } : {}),
//         connectTimeout: 3000,
//         lazyConnect: true,
//         retryStrategy: () => null, // No retries for test
//         family: 4,
//         showFriendlyErrorStack: true
//       };

//       console.log('🧪 Testing connection with config:', {
//         host: testConfig.host,
//         port: testConfig.port,
//         hasPassword: !!testConfig.password
//       });

//       const testClient = new Redis(testConfig);

//       const timeout = setTimeout(() => {
//         testClient.disconnect();
//         reject(new Error('Redis connection test timeout'));
//       }, 3000);

//       testClient.on('connect', () => {
//         clearTimeout(timeout);
//         testClient.disconnect();
//         resolve();
//       });

//       testClient.on('error', (error) => {
//         clearTimeout(timeout);
//         testClient.disconnect();
//         reject(error);
//       });

//       testClient.connect().catch(reject);
//     });
//   }

//   _setupEventListeners() {
//     this.client.on('connect', () => {
//       console.log('🔌 Redis client connected');
//     });

//     this.client.on('ready', () => {
//       console.log('🎯 Redis client ready for operations');
//       this.isConnected = true;
//     });

//     this.client.on('error', (error) => {
//       // Don't mark as disconnected for auth errors during connection
//       if (!error.message.includes('NOAUTH') && !error.message.includes('WRONGPASS')) {
//         this.isConnected = false;
//       }

//       // Don't spam logs with connection refused errors
//       if (!error.message.includes('ECONNREFUSED')) {
//         console.error('❌ Redis client error:', error.message);
//         console.error('Redis error details:', error);
//       } else {
//         console.error('❌ Redis connection refused');
//       }
//     });

//     this.client.on('close', () => {
//       console.log('🔌 Redis client connection closed');
//       this.isConnected = false;
//     });

//     this.client.on('reconnecting', () => {
//       console.log('🔄 Redis client reconnecting...');
//       this.isConnected = false;
//     });

//     this.client.on('end', () => {
//       console.log('🔚 Redis client connection ended');
//       this.isConnected = false;
//     });
//   }

//   async _waitForConnection() {
//     return new Promise((resolve, reject) => {
//       const timeout = setTimeout(() => {
//         reject(new Error('Redis connection timeout'));
//       }, redisConfig.connectTimeout);

//       let connected = false;

//       this.client.on('ready', () => {
//         if (!connected) {
//           connected = true;
//           clearTimeout(timeout);
//           resolve();
//         }
//       });

//       this.client.on('error', (error) => {
//         if (!connected) {
//           clearTimeout(timeout);
//           reject(error);
//         }
//       });

//       // Start connection
//       this.client.connect().catch((error) => {
//         if (!connected) {
//           clearTimeout(timeout);
//           reject(error);
//         }
//       });
//     });
//   }

//   // Health check with better error handling
//   async healthCheck() {
//     try {
//       if (!this.client || !this.isConnected) {
//         return {
//           status: 'disconnected',
//           error: 'Redis client not connected',
//           timestamp: new Date().toISOString(),
//           host: `${redisConfig.host}:${redisConfig.port}`
//         };
//       }

//       const start = Date.now();
//       const result = await this.client.ping();
//       const latency = Date.now() - start;

//       return {
//         status: 'healthy',
//         latency: `${latency}ms`,
//         response: result,
//         timestamp: new Date().toISOString(),
//         host: `${redisConfig.host}:${redisConfig.port}`
//       };
//     } catch (error) {
//       return {
//         status: 'unhealthy',
//         error: error.message,
//         timestamp: new Date().toISOString(),
//         host: `${redisConfig.host}:${redisConfig.port}`
//       };
//     }
//   }

//   // Get client instance with connection check
//   getClient() {
//     if (!this.client) {
//       throw new Error('Redis client not initialized. Call connect() first.');
//     }

//     if (!this.isConnected) {
//       console.warn('⚠️ Redis client not connected, attempting to reconnect...');
//       // Don't throw error, let the operation attempt and handle its own error
//     }

//     return this.client;
//   }

//   // Safe get client (returns null if not connected)
//   getClientSafe() {
//     if (!this.client || !this.isConnected) {
//       return null;
//     }
//     return this.client;
//   }

//   // Disconnect with proper cleanup
//   async disconnect() {
//     if (this.client) {
//       console.log('🔌 Disconnecting Redis client...');
//       try {
//         await this.client.quit();
//       } catch (error) {
//         console.warn('Warning during Redis disconnect:', error.message);
//       }
//       this.client = null;
//       this.isConnected = false;
//       this.connectionPromise = null;
//       this.connectionAttempts = 0;
//     }
//   }

//   // Test operations with better error handling
//   async testOperations() {
//     try {
//       const client = this.getClient();
//       if (!client) {
//         return { success: false, error: 'No Redis client available' };
//       }

//       // Test basic operations
//       const testKey = 'test:connection:' + Date.now();
//       await client.set(testKey, 'working', 'EX', 60);
//       const value = await client.get(testKey);
//       await client.del(testKey); // Cleanup

//       console.log('✅ Redis test operations successful');
//       return { success: true, testValue: value };
//     } catch (error) {
//       console.error('❌ Redis test operations failed:', error.message);
//       return { success: false, error: error.message };
//     }
//   }

//   // Force reconnect
//   async forceReconnect() {
//     console.log('🔄 Force reconnecting Redis...');
//     await this.disconnect();
//     this.connectionPromise = null;
//     return this.connect();
//   }
// }

// // Create singleton instance
// const redisManager = new RedisManager();

// // Convenience functions
// export const createRedisClient = () => redisManager.connect();
// export const getRedisClient = () => redisManager.getClient();
// export const getRedisClientSafe = () => redisManager.getClientSafe();
// export const checkRedisHealth = () => redisManager.healthCheck();
// export const disconnectRedis = () => redisManager.disconnect();
// export const testRedisOperations = () => redisManager.testOperations();
// export const forceReconnectRedis = () => redisManager.forceReconnect();

// // Export manager and config
// export { redisManager, redisConfig };
// export default redisManager;

// // Graceful shutdown with better error handling
// const gracefulShutdown = async (signal) => {
//   console.log(`🛑 Received ${signal}, closing Redis connection...`);
//   try {
//     await redisManager.disconnect();
//     console.log('✅ Redis connection closed successfully');
//   } catch (error) {
//     console.error('❌ Error during Redis shutdown:', error.message);
//   }
//   process.exit(0);
// };

// process.on('SIGINT', () => gracefulShutdown('SIGINT'));
// process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// // Handle uncaught exceptions
// process.on('uncaughtException', async (error) => {
//   console.error('🚨 Uncaught Exception:', error);
//   await redisManager.disconnect();
//   process.exit(1);
// });

// process.on('unhandledRejection', async (reason, promise) => {
//   console.error('🚨 Unhandled Rejection at:', promise, 'reason:', reason);
//   await redisManager.disconnect();
//   process.exit(1);
// });