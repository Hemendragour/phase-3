 
// /**
//  * cache.middleware.js
//  * Professional-level caching middleware for auth-service-phase3-kafka
//  * Caches HTTP responses in Redis
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import CacheUtil from '../utils/cache.util.js';
// import LoggerUtil from '../utils/logger.util.js';
// import redisConfig from '../config/database/redis.config.js';

// const cacheMiddleware = (options = { ttl: redisConfig.ttl.default }) => async (req, res, next) => {
//   const ipAddress = req.ip;
//   const userId = req.user?.userId || 'anonymous';
//   const cacheKey = `response:${req.method}:${req.path}:${userId}`;

//   try {
//     // Check cache
//     const cachedResponse = await CacheUtil.get(cacheKey);
//     if (cachedResponse) {
//       LoggerUtil.info('Cache hit', { cacheKey, userId, ipAddress });
//       res.set('X-Cache', 'HIT');
//       return res.status(200).json(JSON.parse(cachedResponse));
//     }

//     // Override res.json to cache response
//     const originalJson = res.json;
//     res.json = (data) => {
//       if (res.statusCode === 200 && data?.success) {
//         CacheUtil.set(cacheKey, JSON.stringify(data), options.ttl)
//           .catch((error) => LoggerUtil.error('Cache set failed', { error: error.message, cacheKey }));
//       }
//       return originalJson.call(res, data);
//     };

//     res.set('X-Cache', 'MISS');
//     LoggerUtil.info('Cache miss', { cacheKey, userId, ipAddress });
//     next();
//   } catch (error) {
//     LoggerUtil.error('Cache middleware failed', { error: error.message, userId, ipAddress });
//     next();
//   }
// };

// export default cacheMiddleware;
 


// import CacheUtil from '../utils/cache.util.js';
// import LoggerUtil from '../utils/logger.util.js';
// // import redisConfig from '../config/database/redis.config.js';

// const cacheMiddleware = (options = { ttl: redisConfig.ttl.default || 3600 }) => async (req, res, next) => {
//   const ipAddress = req.ip;
//   const userId = req.user?.userId || 'anonymous';
//   const sanitizePath = (path) => path.split('?')[0].replace(/[^a-zA-Z0-9:/]/g, '_');
//   const cacheKey = `response:${req.method}:${sanitizePath(req.path)}:${userId}`;
//   const ttl = Number.isInteger(options.ttl) && options.ttl > 0 ? options.ttl : 3600;

//   try {
//     // Check cache
//     const cachedResponse = await CacheUtil.get(cacheKey);
//     if (cachedResponse) {
//       LoggerUtil.info('Cache hit', { cacheKey, userId, ipAddress });
//       res.set('X-Cache', 'HIT');
//       return res.status(200).json(JSON.parse(cachedResponse));
//     }

//     // Override res.json to cache response
//     const originalJson = res.json;
//     res.json = (data) => {
//       if (res.statusCode === 200 && data?.success && !data?.token) {
//         try {
//           JSON.stringify(data); // Test serialization
//           CacheUtil.set(cacheKey, JSON.stringify(data), ttl)
//             .catch((error) => LoggerUtil.error('Cache set failed', { error: error.message, cacheKey }));
//         } catch (error) {
//           LoggerUtil.error('Invalid JSON data', { error: error.message, cacheKey });
//         }
//       }
//       return originalJson.call(res, data);
//     };

//     res.set('X-Cache', 'MISS');
//     LoggerUtil.info('Cache miss', { cacheKey, userId, ipAddress });
//     next();
//   } catch (error) {
//     LoggerUtil.error('Cache middleware failed', { error: error.message, userId, ipAddress });
//     next();
//   }
// };

// export default cacheMiddleware;