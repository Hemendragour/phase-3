
// /**
//  * app.js
//  * Main application entry point for auth-service-phase3-kafka
//  * Initializes Express server, middleware, routes, workers, queues, observability, metrics, and database connections
//  * Optimized for 400M users, compliant with NIST 800-63B and OWASP guidelines
//  * Integrates with Kafka, Redis, MongoDB, Prometheus, and OpenTelemetry
//  */

// import express from 'express';
// import helmet from 'helmet';
// import cors from 'cors';
// import compression from 'compression';
// import rateLimit from 'express-rate-limit';
// import mongoose from 'mongoose';
// import dotenv from 'dotenv';
// import LoggerUtil from './utils/logger.util.js';
// import WorkerManager from './workers/index.js';
// import QueueManager from './queues/queueManager.js';
// import { initializeTracer, tracer } from './observability/tracing/tracer.js';
// import { initializeHttpInstrumentation } from './observability/tracing/instrumentation/http.instrumentation.js';
// import { initializeKafkaInstrumentation } from './observability/tracing/instrumentation/kafka.instrumentation.js';
// import { initializeMongoInstrumentation } from './observability/tracing/instrumentation/mongodb.instrumentation.js';
// import { initializeRedisInstrumentation } from './observability/tracing/instrumentation/redis.instrumentation.js';
// import { initializeMetrics, redisCacheHitRatio } from './metrics/custom-metrics.js';
// import { initializePrometheusExporter, prometheusRouter } from './metrics/exporters/prometheus.exporter.js';
// import { initializeStructuredLogger, logger } from './metrics/logging/structured-logger.js';
// import { correlationIdMiddleware } from './metrics/logging/correlation-id.js';
// import { initializeLogAggregator } from './metrics/logging/log-aggregator.js';
// import { initializeSLOMonitor } from './metrics/slo/slo-monitor.js';
// import AuthRoutes from './routes/auth.routes.js';
// import PasswordRoutes from './routes/password.routes.js';
// import AuditProducer from './kafka/producers/audit.producer.js';
// import  redis} from './database/redis.js';
// import { v4 as uuidv4 } from 'uuid';

// // Load environment variables
// dotenv.config();

// // Initialize Express app
// const app = express();

// // Middleware for request parsing and security
// app.use(express.json({ limit: '10kb' }));
// app.use(express.urlencoded({ extended: true, limit: '10kb' }));
// app.use(helmet()); // Secure HTTP headers
// app.use(cors({ origin: process.env.CORS_ORIGIN || '*' })); // Configurable CORS
// app.use(compression()); // Gzip compression
// app.use(correlationIdMiddleware); // Request correlation ID

// // Rate limiting to prevent brute-force attacks
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // 100 requests per IP
//   message: 'Too many requests from this IP, please try again later.',
// });
// app.use('/api', limiter);

// // Health check endpoint
// app.get('/health', (req, res) => {
//   res.status(200).json({ status: 'healthy', uptime: process.uptime() });
// });

// // Routes
// app.use('/api/auth', AuthRoutes);
// app.use('/api/password', PasswordRoutes);
// app.use('/api', prometheusRouter); // Prometheus metrics endpoint

// // Error handling middleware
// app.use((err, req, res, next) => {
//   logger.error('Unhandled error', { error: err.message, stack: err.stack });
//   AuditProducer.connect()
//     .then(() =>
//       AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: req.body.userId || null,
//         action: 'UNHANDLED_ERROR',
//         ipAddress: req.ip || 'unknown',
//         status: 'ERROR',
//         severity: 'CRITICAL',
//         timestamp: new Date().toISOString(),
//         metadata: { error: err.message, path: req.path },
//       })
//     )
//     .catch((auditErr) => logger.error('Audit logging failed', { error: auditErr.message }))
//     .finally(() => AuditProducer.disconnect());

//   res.status(err.status || 500).json({
//     status: 'error',
//     message: err.message || 'Internal server error',
//   });
// });

// // Initialize application
// async function initializeApp() {
//   try {
//     // Connect to MongoDB
//     await mongoose.connect(process.env.MONGODB_URI, {
//       useNewUrlParser: true,
//       useUnifiedTopology: true,
//       maxPoolSize: 100, // Support high concurrency
//     });
//     logger.info('MongoDB connected', { uri: process.env.MONGODB_URI.replace(/\/\/.*@/, '//[redacted]@') });

//     // Connect to Redis
//     await RedisClient.connect();
//     logger.info('Redis connected', { nodes: process.env.REDIS_NODES });

//     // Initialize observability
//     await initializeTracer();
//     await initializeHttpInstrumentation();
//     await initializeKafkaInstrumentation();
//     await initializeMongoInstrumentation();
//     await initializeRedisInstrumentation();
//     logger.info('Observability layer initialized');

//     // Initialize metrics and logging
//     await initializeMetrics();
//     await initializePrometheusExporter();
//     await initializeStructuredLogger();
//     await initializeLogAggregator();
//     await initializeSLOMonitor();
//     logger.info('Metrics and logging initialized');

//     // Initialize queues and workers
//     await QueueManager.initializeQueues();
//     await WorkerManager.startWorkers();
//     logger.info('Queues and workers initialized');

//     // Start server
//     const port = process.env.PORT || 3000;
//     app.listen(port, () => {
//       logger.info(`Server running on port ${port}`, { environment: process.env.NODE_ENV });

//       // Log server startup audit event
//       AuditProducer.connect()
//         .then(() =>
//           AuditProducer.sendAuditEvent({
//             eventId: uuidv4(),
//             userId: null,
//             action: 'SERVER_STARTED',
//             ipAddress: 'system',
//             status: 'SUCCESS',
//             severity: 'LOW',
//             timestamp: new Date().toISOString(),
//             metadata: { port, environment: process.env.NODE_ENV },
//           })
//         )
//         .catch((err) => logger.error('Audit logging failed', { error: err.message }))
//         .finally(() => AuditProducer.disconnect());
//     });

//     // Update Redis cache hit ratio periodically
//     setInterval(async () => {
//       const stats = await RedisClient.getStats();
//       redisCacheHitRatio.set(stats.hits / (stats.hits + stats.misses) || 0);
//     }, 60000); // Update every minute

//   } catch (error) {
//     logger.error('Application initialization failed', { error: error.message });
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: null,
//       action: 'APP_INIT_FAILED',
//       ipAddress: 'system',
//       status: 'ERROR',
//       severity: 'CRITICAL',
//       timestamp: new Date().toISOString(),
//       metadata: { error: error.message },
//     });
//     await AuditProducer.disconnect();
//     process.exit(1);
//   }
// }

// // Graceful shutdown
// process.on('SIGTERM', async () => {
//   logger.info('SIGTERM received, shutting down');
//   try {
//     await WorkerManager.stopWorkers();
//     await QueueManager.closeQueues();
//     await RedisClient.disconnect();
//     await mongoose.disconnect();
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: null,
//       action: 'SERVER_SHUTDOWN',
//       ipAddress: 'system',
//       status: 'SUCCESS',
//       severity: 'LOW',
//       timestamp: new Date().toISOString(),
//       metadata: {},
//     });
//     await AuditProducer.disconnect();
//     process.exit(0);
//   } catch (error) {
//     logger.error('Shutdown failed', { error: error.message });
//     process.exit(1);
//   }
// });

// // Start application
// initializeApp();

// export default app;


/**
 * app.js
 * Main application entry point for auth-service-phase3-kafka
 * Initializes Express server, middleware, routes, workers, queues, observability, metrics, and database connections
 * Optimized for 400M users, compliant with NIST 800-63B and OWASP guidelines
 * Integrates with Kafka, Redis, MongoDB, Prometheus, and OpenTelemetry
 */

// import express from 'express';
// import helmet from 'helmet';
// import cors from 'cors';
// import compression from 'compression';
// import rateLimit from 'express-rate-limit';
// import mongoose from 'mongoose';
// import dotenv from 'dotenv';
// import { v4 as uuidv4 } from 'uuid';

// // Utils
// import LoggerUtil from './utils/logger.util.js';

// // Workers and Queues
// import WorkerManager from './workers/index.js';
// import QueueManager from './queues/queueManager.js';

// // Observability - Tracing
// import { initializeTracer, tracer } from './observability/tracing/tracer.js';
// import { initializeHttpInstrumentation } from './observability/tracing/instrumentation/http.instrumentation.js';
// import { initializeKafkaInstrumentation } from './observability/tracing/instrumentation/kafka.instrumentation.js';
// import { initializeMongoInstrumentation } from './observability/tracing/instrumentation/mongodb.instrumentation.js';
// import { initializeRedisInstrumentation } from './observability/tracing/instrumentation/redis.instrumentation.js';

// // Observability - Metrics
// import { initializeMetrics, redisCacheHitRatio } from './observability/metrics/custom-metrics.js';
// import { initializePrometheusExporter, prometheusRouter } from './observability/metrics/exporters/prometheus.exporter.js';

// // Observability - Logging
// import { initializeStructuredLogger } from './observability/logging/structured-logger.js';
// import { correlationIdMiddleware } from './observability/logging/correlation-id.js';
// import { initializeLogAggregator } from './observability/logging/log-aggregator.js';

// // Observability - SLO
// import { initializeSLOMonitor } from './observability/slo/slo-monitor.js';

// // Routes
// import AuthRoutes from './routes/v1/auth.routes.js';
// import PasswordRoutes from './routes/v1/password.routes.js';
// import MFARoutes from './routes/v1/mfa.routes.js';
// import OAuthRoutes from './routes/v1/oauth.routes.js';
// import TokenRoutes from './routes/v1/token.routes.js';
// import UserRoutes from './routes/v1/user.routes.js';
// import AdminRoutes from './routes/v1/admin.routes.js';
// import AnalyticsRoutes from './routes/v1/analytics.routes.js';
// import HealthRoutes from './routes/v1/health.routes.js';

// // Kafka
// import AuditProducer from './kafka/producers/audit.producer.js';

// // Database
// import { redis } from './database/redis.js';

// // Middleware
// import authMiddleware from './middleware/auth.middleware.js';
// import validationMiddleware from './middleware/validation.middleware.js';
// import rateLimitMiddleware from './middleware/rateLimit.middleware.js';
// import securityMiddleware from './middleware/security.middleware.js';
// import cacheMiddleware from './middleware/cache.middleware.js';
// import auditMiddleware from './middleware/audit.middleware.js';
// import corsMiddleware from './middleware/cors.middleware.js';
// import errorMiddleware from './middleware/error.middleware.js';

// // Load environment variables
// dotenv.config();

// // Initialize Express app
// const app = express();

// // Initialize logger instance
// // const logger = new LoggerUtil();
// const logger = LoggerUtil;


// // Middleware for request parsing
// app.use(express.json({ limit: '10kb' }));
// app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// // Security middleware
// app.use(helmet());
// app.use(corsMiddleware || cors({ origin: process.env.CORS_ORIGIN || '*' }));
// app.use(compression());
// app.use(correlationIdMiddleware);
// app.use(securityMiddleware);

// // Rate limiting to prevent brute-force attacks
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // 100 requests per IP
//   message: 'Too many requests from this IP, please try again later.',
// });
// app.use('/api', limiter);

// // Additional middleware
// app.use(auditMiddleware);

// // Health check endpoint (doesn't require auth)
// app.use('/api/health', HealthRoutes);

// // API Routes
// app.use('/api/v1/auth', AuthRoutes);
// app.use('/api/v1/password', PasswordRoutes);
// app.use('/api/v1/mfa', MFARoutes);
// app.use('/api/v1/oauth', OAuthRoutes);
// app.use('/api/v1/token', TokenRoutes);
// app.use('/api/v1/user', UserRoutes);
// app.use('/api/v1/admin', AdminRoutes);
// app.use('/api/v1/analytics', AnalyticsRoutes);

// // Metrics endpoint
// app.use('/metrics', prometheusRouter);

// // Error handling middleware (should be last)
// app.use(errorMiddleware);

// // Fallback error handler
// app.use((err, req, res, next) => {
//   logger.error('Unhandled error', { error: err.message, stack: err.stack });

//   // Audit log for unhandled errors
//   AuditProducer.connect()
//     .then(() =>
//       AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: req.user?.id || null,
//         action: 'UNHANDLED_ERROR',
//         ipAddress: req.ip || 'unknown',
//         status: 'ERROR',
//         severity: 'CRITICAL',
//         timestamp: new Date().toISOString(),
//         metadata: { error: err.message, path: req.path },
//       })
//     )
//     .catch((auditErr) => logger.error('Audit logging failed', { error: auditErr.message }))
//     .finally(() => AuditProducer.disconnect());

//   res.status(err.status || 500).json({
//     status: 'error',
//     message: process.env.NODE_ENV === 'production'
//       ? 'Internal server error'
//       : err.message || 'Internal server error',
//   });
// });

// // Initialize application
// async function initializeApp() {
//   try {
//     // Initialize logger first
//     await initializeStructuredLogger();
//     logger.info('Starting application initialization');

//     // Connect to MongoDB
//     await mongoose.connect(process.env.MONGODB_URI, {
//       // useNewUrlParser: true,
//       // useUnifiedTopology: true,
//       maxPoolSize: 100, // Support high concurrency
//       serverSelectionTimeoutMS: 5000,
//       socketTimeoutMS: 45000,
//     });
//     logger.info('MongoDB connected', {
//       uri: process.env.MONGODB_URI.replace(/\/\/.*@/, '//[redacted]@')
//     });

//     // Connect to Redis
//     await redis.redis.initializeCluster();
//     logger.info('Redis connected', { nodes: process.env.REDIS_NODES });

//     // Initialize observability
//     await initializeTracer();
//     await initializeHttpInstrumentation();
//     await initializeKafkaInstrumentation();
//     await initializeMongoInstrumentation();
//     await initializeRedisInstrumentation();
//     logger.info('Observability layer initialized');

//     // Initialize metrics and logging
//     await initializeMetrics();
//     await initializePrometheusExporter();
//     await initializeLogAggregator();
//     await initializeSLOMonitor();
//     logger.info('Metrics and logging initialized');

//     // Initialize queues and workers
//     await QueueManager.initializeQueues();
//     await WorkerManager.startWorkers();
//     logger.info('Queues and workers initialized');

//     // Initialize Kafka producers
//     await AuditProducer.connect();
//     logger.info('Kafka producers initialized');

//     // Start server
//     const port = process.env.PORT || 3000;
//     const server = app.listen(port, () => {
//       logger.info(`Server running on port ${port}`, {
//         environment: process.env.NODE_ENV,
//         version: process.env.APP_VERSION || '1.0.0',
//         phase: 'phase3-kafka'
//       });

//       // Log server startup audit event
//       AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'SERVER_STARTED',
//         ipAddress: 'system',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         timestamp: new Date().toISOString(),
//         metadata: {
//           port,
//           environment: process.env.NODE_ENV,
//           version: process.env.APP_VERSION || '1.0.0'
//         },
//       }).catch((err) => logger.error('Startup audit logging failed', { error: err.message }));
//     });

//     // Update Redis cache hit ratio periodically
//     setInterval(async () => {
//       try {
//         const stats = await redis.getStats();
//         if (stats && typeof stats.hits === 'number' && typeof stats.misses === 'number') {
//           const ratio = stats.hits / (stats.hits + stats.misses) || 0;
//           redisCacheHitRatio.set(ratio);
//         }
//       } catch (error) {
//         logger.error('Failed to update cache hit ratio', { error: error.message });
//       }
//     }, 60000); // Update every minute

//     // Store server reference for graceful shutdown
//     app.locals.server = server;

//   } catch (error) {
//     logger.error('Application initialization failed', {
//       error: error.message,
//       stack: error.stack
//     });

//     // Try to log audit event even if initialization failed
//     try {
//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'APP_INIT_FAILED',
//         ipAddress: 'system',
//         status: 'ERROR',
//         severity: 'CRITICAL',
//         timestamp: new Date().toISOString(),
//         metadata: { error: error.message },
//       });
//       await AuditProducer.disconnect();
//     } catch (auditError) {
//       console.error('Failed to log initialization failure audit event:', auditError);
//     }

//     process.exit(1);
//   }
// }

// // Graceful shutdown handler
// // async function gracefulShutdown(signal) {
// //   logger.info(`${signal} received, starting graceful shutdown`);

// //   try {
// //     // Stop accepting new connections
// //     if (app.locals.server) {
// //       app.locals.server.close(() => {
// //         logger.info('HTTP server closed');
// //       });
// //     }

// //     // Give ongoing requests 30 seconds to complete
// //     const shutdownTimeout = setTimeout(() => {
// //       logger.error('Graceful shutdown timeout, forcing exit');
// //       process.exit(1);
// //     }, 30000);

// //     // Stop workers and queues
// //     await WorkerManager.stopWorkers();
// //     logger.info('Workers stopped');

// //     await QueueManager.closeQueues();
// //     logger.info('Queues closed');

// //     // Disconnect from databases
// //     await redis.disconnect();
// //     logger.info('Redis disconnected');

// //     await mongoose.disconnect();
// //     logger.info('MongoDB disconnected');

// //     // Send shutdown audit event
// //     await AuditProducer.sendAuditEvent({
// //       eventId: uuidv4(),
// //       userId: null,
// //       action: 'SERVER_SHUTDOWN',
// //       ipAddress: 'system',
// //       status: 'SUCCESS',
// //       severity: 'LOW',
// //       timestamp: new Date().toISOString(),
// //       metadata: { signal },
// //     });

// //     await AuditProducer.disconnect();
// //     logger.info('Kafka producers disconnected');

// //     clearTimeout(shutdownTimeout);
// //     logger.info('Graceful shutdown completed');
// //     process.exit(0);

// //   } catch (error) {
// //     logger.error('Graceful shutdown failed', { error: error.message });
// //     process.exit(1);
// //   }
// // }

// // Handle shutdown signals
// // process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
// // process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// // // Handle uncaught exceptions
// // process.on('uncaughtException', (error) => {
// //   logger.error('Uncaught exception', {
// //     error: error.message,
// //     stack: error.stack
// //   });
// //   gracefulShutdown('UNCAUGHT_EXCEPTION');
// // });

// // // Handle unhandled promise rejections
// // process.on('unhandledRejection', (reason, promise) => {
// //   logger.error('Unhandled rejection', {
// //     reason,
// //     promise
// //   });
// //   gracefulShutdown('UNHANDLED_REJECTION');
// // });

// // Start application
// initializeApp();

// export default app;


// import express from 'express';
// import helmet from 'helmet';
// import cors from 'cors';
// import compression from 'compression';
// import rateLimit from 'express-rate-limit';
// import mongoose from 'mongoose';
// import dotenv from 'dotenv';
// import { v4 as uuidv4 } from 'uuid';

// // Utils
// import LoggerUtil from './utils/logger.util.js';

// // Workers and Queues
// // import WorkerManager from './workers/index.js';
// import QueueManager from './queues/queueManager.js';

// // Observability - Tracing
// import { initializeTracer, tracer } from './observability/tracing/tracer.js';
// import { initializeHttpInstrumentation } from './observability/tracing/instrumentation/http.instrumentation.js';
// import { initializeKafkaInstrumentation } from './observability/tracing/instrumentation/kafka.instrumentation.js';
// import { initializeMongoInstrumentation } from './observability/tracing/instrumentation/mongodb.instrumentation.js';
// import { initializeRedisInstrumentation } from './observability/tracing/instrumentation/redis.instrumentation.js';

// // Observability - Metrics
// import { initializeMetrics, redisCacheHitRatio } from './observability/metrics/custom-metrics.js';
// import { initializePrometheusExporter, prometheusRouter } from './observability/metrics/exporters/prometheus.exporter.js';

// // Observability - Logging
// import { initializeStructuredLogger } from './observability/logging/structured-logger.js';
// import { correlationIdMiddleware } from './observability/logging/correlation-id.js';
// import { initializeLogAggregator } from './observability/logging/log-aggregator.js';

// // Observability - SLO
// import { initializeSLOMonitor } from './observability/slo/slo-monitor.js';

// // Routes
// import AuthRoutes from './routes/v1/auth.routes.js';
// import PasswordRoutes from './routes/v1/password.routes.js';
// import MFARoutes from './routes/v1/mfa.routes.js';
// import OAuthRoutes from './routes/v1/oauth.routes.js';
// import TokenRoutes from './routes/v1/token.routes.js';
// import UserRoutes from './routes/v1/user.routes.js';
// import AdminRoutes from './routes/v1/admin.routes.js';
// import AnalyticsRoutes from './routes/v1/analytics.routes.js';
// import HealthRoutes from './routes/v1/health.routes.js';

// // Kafka
// import AuditProducer from './kafka/producers/audit.producer.js';

// // Database
// // import { redis } from './database/redis.js';

// // Middleware
// import authMiddleware from './middleware/auth.middleware.js';
// import validationMiddleware from './middleware/validation.middleware.js';
// import rateLimitMiddleware from './middleware/rateLimit.middleware.js';
// import securityMiddleware from './middleware/security.middleware.js';
// // import cacheMiddleware from './middleware/cache.middleware.js';
// import auditMiddleware from './middleware/audit.middleware.js';
// import corsMiddleware from './middleware/cors.middleware.js';
// import errorMiddleware from './middleware/error.middleware.js';



// // Suppress IoRedis 6379 connection errors completely
// import { EventEmitter } from 'events';

// // Backup original emit method
// const originalEmit = EventEmitter.prototype.emit;

// // Override emit to suppress Redis 6379 errors







// // Load environment variables
// dotenv.config();

// // Initialize Express app
// const app = express();

// // Initialize logger instance
// // const logger = new LoggerUtil();
// const logger = LoggerUtil;


// // Middleware for request parsing
// app.use(express.json({ limit: '10kb' }));
// app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// // Security middleware
// app.use(helmet());
// app.use(corsMiddleware || cors({ origin: process.env.CORS_ORIGIN || '*' }));
// app.use(compression());
// app.use(correlationIdMiddleware);
// app.use(securityMiddleware);

// // Rate limiting to prevent brute-force attacks
// const limiter = rateLimit({
//   windowMs: 15 * 60 * 1000, // 15 minutes
//   max: 100, // 100 requests per IP
//   message: 'Too many requests from this IP, please try again later.',
// });
// app.use('/api', limiter);

// // Additional middleware
// app.use(auditMiddleware);

// // Health check endpoint (doesn't require auth)
// app.use('/api/health', HealthRoutes);

// // API Routes
// app.use('/api/v1/auth', AuthRoutes);
// app.use('/api/v1/password', PasswordRoutes);
// app.use('/api/v1/mfa', MFARoutes);
// app.use('/api/v1/oauth', OAuthRoutes);
// app.use('/api/v1/token', TokenRoutes);
// app.use('/api/v1/user', UserRoutes);
// app.use('/api/v1/admin', AdminRoutes);
// app.use('/api/v1/analytics', AnalyticsRoutes);

// // Metrics endpoint
// app.use('/metrics', prometheusRouter);

// // Error handling middleware (should be last)
// app.use(errorMiddleware);

// // Fallback error handler
// app.use((err, req, res, next) => {
//   logger.error('Unhandled error', { error: err.message, stack: err.stack });

//   // Audit log for unhandled errors
//   AuditProducer.connect()
//     .then(() =>
//       AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: req.user?.id || null,
//         action: 'UNHANDLED_ERROR',
//         ipAddress: req.ip || 'unknown',
//         status: 'ERROR',
//         severity: 'CRITICAL',
//         timestamp: new Date().toISOString(),
//         metadata: { error: err.message, path: req.path },
//       })
//     )
//     .catch((auditErr) => logger.error('Audit logging failed', { error: auditErr.message }))
//     .finally(() => AuditProducer.disconnect());

//   res.status(err.status || 500).json({
//     status: 'error',
//     message: process.env.NODE_ENV === 'production'
//       ? 'Internal server error'
//       : err.message || 'Internal server error',
//   });
// });

// // Initialize application
// async function initializeApp() {
//   try {
//     // Initialize logger first
//     // await initializeStructuredLogger();   
//     logger.info('Starting application initialization');

//     // Connect to MongoDB
//     await mongoose.connect(process.env.MONGODB_URI, {
//       // useNewUrlParser: true,
//       // useUnifiedTopology: true,
//       maxPoolSize: 100, // Support high concurrency
//       serverSelectionTimeoutMS: 5000,
//       socketTimeoutMS: 45000,
//     });
//     logger.info('MongoDB connected', {
//       uri: process.env.MONGODB_URI.replace(/\/\/.*@/, '//[redacted]@')
//     });

//     // Connect to Redis - FIXED: Use initializeCluster() instead of connect()
//     await // NEW (single Redis method)
//       // await redis.initialize();
//       logger.info('Redis connected', { nodes: process.env.REDIS_NODES });

//     // Initialize observability
//     await initializeTracer();
//     await initializeHttpInstrumentation();
//     await initializeKafkaInstrumentation();
//     await initializeMongoInstrumentation();
//     await initializeRedisInstrumentation();
//     logger.info('Observability layer initialized');

//     // Initialize metrics and logging
//     await initializeMetrics();
//     await initializePrometheusExporter();
//     await initializeLogAggregator();
//     await initializeSLOMonitor();
//     logger.info('Metrics and logging initialized');

//     // Initialize queues and workers
//     // Initialize queues and workers
//     await QueueManager.initializeQueues();
//     const workerManager = new WorkerManager();
//     await workerManager.startWorkers();
//     logger.info('Queues and workers initialized');
//     // Initialize Kafka producers
//     await AuditProducer.connect();
//     logger.info('Kafka producers initialized');

//     // Start server
//     const port = process.env.PORT || 3000;
//     const server = app.listen(port, () => {
//       logger.info(`Server running on port ${port}`, {
//         environment: process.env.NODE_ENV,
//         version: process.env.APP_VERSION || '1.0.0',
//         phase: 'phase3-kafka'
//       });

//       // Log server startup audit event
//       AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'SERVER_STARTED',
//         ipAddress: 'system',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         timestamp: new Date().toISOString(),
//         metadata: {
//           port,
//           environment: process.env.NODE_ENV,
//           version: process.env.APP_VERSION || '1.0.0'
//         },
//       }).catch((err) => logger.error('Startup audit logging failed', { error: err.message }));
//     });

//     // Update Redis cache hit ratio periodically
//     setInterval(async () => {
//       try {
//         const stats = await redis.getStats();
//         if (stats && typeof stats.hits === 'number' && typeof stats.misses === 'number') {
//           const ratio = stats.hits / (stats.hits + stats.misses) || 0;
//           redisCacheHitRatio.set(ratio);
//         }
//       } catch (error) {
//         logger.error('Failed to update cache hit ratio', { error: error.message });
//       }
//     }, 60000); // Update every minute

//     // Store server reference for graceful shutdown
//     app.locals.server = server;

//   } catch (error) {
//     logger.error('Application initialization failed', {
//       error: error.message,
//       stack: error.stack
//     });

//     // Try to log audit event even if initialization failed
//     try {
//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'APP_INIT_FAILED',
//         ipAddress: 'system',
//         status: 'ERROR',
//         severity: 'CRITICAL',
//         timestamp: new Date().toISOString(),
//         metadata: { error: error.message },
//       });
//       await AuditProducer.disconnect();
//     } catch (auditError) {
//       console.error('Failed to log initialization failure audit event:', auditError);
//     }

//     process.exit(1);
//   }
// }

// // Graceful shutdown handler
// // async function gracefulShutdown(signal) {
// //   logger.info(`${signal} received, starting graceful shutdown`);

// //   try {
// //     // Stop accepting new connections
// //     if (app.locals.server) {
// //       app.locals.server.close(() => {
// //         logger.info('HTTP server closed');
// //       });
// //     }

// //     // Give ongoing requests 30 seconds to complete
// //     const shutdownTimeout = setTimeout(() => {
// //       logger.error('Graceful shutdown timeout, forcing exit');
// //       process.exit(1);
// //     }, 30000);

// //     // Stop workers and queues
// //     await WorkerManager.stopWorkers();
// //     logger.info('Workers stopped');

// //     await QueueManager.closeQueues();
// //     logger.info('Queues closed');

// //     // Disconnect from databases - FIXED: Use disconnect() method
// //     await redis.disconnect();
// //     logger.info('Redis disconnected');

// //     await mongoose.disconnect();
// //     logger.info('MongoDB disconnected');

// //     // Send shutdown audit event
// //     await AuditProducer.sendAuditEvent({
// //       eventId: uuidv4(),
// //       userId: null,
// //       action: 'SERVER_SHUTDOWN',
// //       ipAddress: 'system',
// //       status: 'SUCCESS',
// //       severity: 'LOW',
// //       timestamp: new Date().toISOString(),
// //       metadata: { signal },
// //     });

// //     await AuditProducer.disconnect();
// //     logger.info('Kafka producers disconnected');

// //     clearTimeout(shutdownTimeout);
// //     logger.info('Graceful shutdown completed');
// //     process.exit(0);

// //   } catch (error) {
// //     logger.error('Graceful shutdown failed', { error: error.message });
// //     process.exit(1);
// //   }
// // }

// // // Handle shutdown signals
// // process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
// // process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// // // Handle uncaught exceptions
// // process.on('uncaughtException', (error) => {
// //   logger.error('Uncaught exception', {
// //     error: error.message,
// //     stack: error.stack
// //   });
// //   gracefulShutdown('UNCAUGHT_EXCEPTION');
// // });

// // Handle unhandled promise rejections
// process.on('unhandledRejection', (reason, promise) => {
//   logger.error('Unhandled rejection', {
//     reason,
//     promise
//   });
//   gracefulShutdown('UNHANDLED_REJECTION');
// });

// // Start application
// initializeApp();

// export default app;

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { v4 as uuidv4 } from 'uuid';

// Utils
import LoggerUtil from './utils/logger.util.js';

// Queues
import QueueManager from './queues/queueManager.js';

// Observability - Tracing
import { initializeTracer } from './observability/tracing/tracer.js';
import { initializeHttpInstrumentation } from './observability/tracing/instrumentation/http.instrumentation.js';
import { initializeKafkaInstrumentation } from './observability/tracing/instrumentation/kafka.instrumentation.js';
import { initializeMongoInstrumentation } from './observability/tracing/instrumentation/mongodb.instrumentation.js';

// Observability - Metrics
import { initializeMetrics } from './observability/metrics/custom-metrics.js';
import { initializePrometheusExporter, prometheusRouter } from './observability/metrics/exporters/prometheus.exporter.js';

// Observability - Logging
import { initializeStructuredLogger } from './observability/logging/structured-logger.js';
import { correlationIdMiddleware } from './observability/logging/correlation-id.js';
import { initializeLogAggregator } from './observability/logging/log-aggregator.js';

// Observability - SLO
import { initializeSLOMonitor } from './observability/slo/slo-monitor.js';

// Routes
import AuthRoutes from './routes/v1/auth.routes.js';
import PasswordRoutes from './routes/v1/password.routes.js';
import MFARoutes from './routes/v1/mfa.routes.js';
import OAuthRoutes from './routes/v1/oauth.routes.js';
import TokenRoutes from './routes/v1/token.routes.js';
import UserRoutes from './routes/v1/user.routes.js';
import AdminRoutes from './routes/v1/admin.routes.js';
import AnalyticsRoutes from './routes/v1/analytics.routes.js';
import HealthRoutes from './routes/v1/health.routes.js';

// Kafka
import AuditProducer from './kafka/producers/audit.producer.js';

// Middleware
import authMiddleware from './middleware/auth.middleware.js';
import validationMiddleware from './middleware/validation.middleware.js';
import rateLimitMiddleware from './middleware/rateLimit.middleware.js';
import securityMiddleware from './middleware/security.middleware.js';
import auditMiddleware from './middleware/audit.middleware.js';
import corsMiddleware from './middleware/cors.middleware.js';
import errorMiddleware from './middleware/error.middleware.js';

// Load environment variables
dotenv.config();

// Initialize Express app
const app = express();

// Initialize logger instance
const logger = LoggerUtil;

// Middleware for request parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Security middleware
app.use(helmet());
app.use(corsMiddleware || cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(compression());
app.use(correlationIdMiddleware);
app.use(securityMiddleware);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per IP
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api', limiter);

// Additional middleware
app.use(auditMiddleware);

// Health check endpoint
app.use('/api/health', HealthRoutes);

// API Routes
app.use('/api/v1/auth', AuthRoutes);
app.use('/api/v1/password', PasswordRoutes);
app.use('/api/v1/mfa', MFARoutes);
app.use('/api/v1/oauth', OAuthRoutes);
app.use('/api/v1/token', TokenRoutes);
app.use('/api/v1/user', UserRoutes);
app.use('/api/v1/admin', AdminRoutes);
app.use('/api/v1/analytics', AnalyticsRoutes);

// Metrics endpoint
app.use('/metrics', prometheusRouter);

// Error handling middleware
app.use(errorMiddleware);

// Fallback error handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });

  AuditProducer.connect()
    .then(() =>
      AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: req.user?.id || null,
        action: 'UNHANDLED_ERROR',
        ipAddress: req.ip || 'unknown',
        status: 'ERROR',
        severity: 'CRITICAL',
        timestamp: new Date().toISOString(),
        metadata: { error: err.message, path: req.path },
      })
    )
    .catch((auditErr) => logger.error('Audit logging failed', { error: auditErr.message }))
    .finally(() => AuditProducer.disconnect());

  res.status(err.status || 500).json({
    status: 'error',
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error',
  });
});

// Initialize application
async function initializeApp() {
  try {
    logger.info('Starting application initialization');

    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      maxPoolSize: 100,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info('MongoDB connected', {
      uri: process.env.MONGODB_URI.replace(/\/\/.*@/, '//[redacted]@'),
    });

    // Initialize observability
    await initializeTracer();
    await initializeHttpInstrumentation();
    await initializeKafkaInstrumentation();
    await initializeMongoInstrumentation();
    logger.info('Observability layer initialized');

    // Initialize metrics and logging
    await initializeMetrics();
    await initializePrometheusExporter();
    await initializeLogAggregator();
    await initializeSLOMonitor();
    logger.info('Metrics and logging initialized');

    // Initialize queues (in-memory)
    await QueueManager.initializeQueues();
    logger.info('Queues initialized');

    // Initialize Kafka producers
    await AuditProducer.connect();
    logger.info('Kafka producers initialized');

    // Start server
    const port = process.env.PORT || 3000;
    const server = app.listen(port, () => {
      logger.info(`Server running on port ${port}`, {
        environment: process.env.NODE_ENV,
        version: process.env.APP_VERSION || '1.0.0',
        phase: 'phase3-kafka',
      });

      AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'SERVER_STARTED',
        ipAddress: 'system',
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: {
          port,
          environment: process.env.NODE_ENV,
          version: process.env.APP_VERSION || '1.0.0',
        },
      }).catch((err) => logger.error('Startup audit logging failed', { error: err.message }));
    });

    app.locals.server = server;

  } catch (error) {
    logger.error('Application initialization failed', {
      error: error.message,
      stack: error.stack,
    });

    try {
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'APP_INIT_FAILED',
        ipAddress: 'system',
        status: 'ERROR',
        severity: 'CRITICAL',
        timestamp: new Date().toISOString(),
        metadata: { error: error.message },
      });
      await AuditProducer.disconnect();
    } catch (auditError) {
      console.error('Failed to log initialization failure audit event:', auditError);
    }

    process.exit(1);
  }
}


//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

// Add at top of app.js
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection:', reason);
  // Don't crash for schema errors
  if (reason.message && reason.message.includes('schemas/ids')) {
    console.log('Schema error ignored, continuing...');
    return;
  }
});
/////////////////////////////////////////////////////////////////////////////

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled rejection', { reason, promise });
  process.exit(1);
});

// Start application
initializeApp();

export default app;