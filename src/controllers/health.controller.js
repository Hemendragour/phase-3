 
// /**
//  * health.controller.js
//  * Professional-level health monitoring controller for auth-service-phase3-kafka
//  * Provides health check endpoints for service and dependencies
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import mongoose from 'mongoose';
// // import Redis from 'ioredis';
// import { Kafka } from 'kafkajs';
// import LoggerUtil from '../utils/logger.util.js';
// import ResponseUtil from '../utils/response.util.js';
// import redisConfig from '../config/database/redis.config.js';
// import kafkaConfig from '../config/kafka/broker.config.js';

// class HealthController {
//   // Basic health check
//   static async healthCheck(req, res) {
//     const ipAddress = req.ip;

//     try {
//       const health = {
//         status: 'healthy',
//         uptime: process.uptime(),
//         timestamp: new Date().toISOString(),
//         dependencies: {
//           mongodb: 'unknown',
//           redis: 'unknown',
//           kafka: 'unknown',
//         },
//       };

//       // Check MongoDB
//       health.dependencies.mongodb =
//         mongoose.connection.readyState === 1 ? 'healthy' : 'unhealthy';

//       // Check Redis
//       const redis = new Redis(redisConfig.clusterNodes, redisConfig.options);
//       await redis.ping();
//       health.dependencies.redis = 'healthy';
//       redis.quit();

//       // Check Kafka
//       const kafka = new Kafka(kafkaConfig);
//       const admin = kafka.admin();
//       await admin.connect();
//       await admin.disconnect();
//       health.dependencies.kafka = 'healthy';

//       LoggerUtil.info('Health check successful', { ipAddress });

//       return res.status(200).json(ResponseUtil.success(health, 'Service is healthy'));
//     } catch (error) {
//       LoggerUtil.error('Health check failed', { error: error.message, ipAddress });
//       return res.status(503).json(
//         ResponseUtil.error('Service unhealthy', 503, [error.message])
//       );
//     }
//   }

//   // Detailed dependency check
//   static async dependencyCheck(req, res) {
//     const ipAddress = req.ip;

//     try {
//       const dependencies = {
//         mongodb: { status: 'unknown', details: {} },
//         redis: { status: 'unknown', details: {} },
//         kafka: { status: 'unknown', details: {} },
//       };

//       // MongoDB details
//       dependencies.mongodb.status =
//         mongoose.connection.readyState === 1 ? 'healthy' : 'unhealthy';
//       dependencies.mongodb.details = {
//         host: mongoose.connection.host,
//         port: mongoose.connection.port,
//         dbName: mongoose.connection.name,
//       };

//       // Redis details
//       const redis = new Redis(redisConfig.clusterNodes, redisConfig.options);
//       const redisInfo = await redis.info();
//       dependencies.redis.status = 'healthy';
//       dependencies.redis.details = { info: redisInfo };
//       redis.quit();

//       // Kafka details
//       const kafka = new Kafka(kafkaConfig);
//       const admin = kafka.admin();
//       await admin.connect();
//       const topics = await admin.listTopics();
//       dependencies.kafka.status = 'healthy';
//       dependencies.kafka.details = { brokers: kafkaConfig.brokers, topics };
//       await admin.disconnect();

//       LoggerUtil.info('Dependency check successful', { ipAddress });

//       return res.status(200).json(ResponseUtil.success(dependencies, 'Dependencies are healthy'));
//     } catch (error) {
//       LoggerUtil.error('Dependency check failed', { error: error.message, ipAddress });
//       return res.status(503).json(
//         ResponseUtil.error('Dependency check failed', 503, [error.message])
//       );
//     }
//   }
// }

// export default HealthController;
 



/**
 * health.controller.js
 * Professional-level health monitoring controller for auth-service-phase3-kafka
 * Provides health check endpoints for service and dependencies
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import { Kafka } from 'kafkajs';
import LoggerUtil from '../utils/logger.util.js';
import ResponseUtil from '../utils/response.util.js';
import kafkaConfig from '../config/kafka/broker.config.js';

class HealthController {
  // Basic health check
  static async healthCheck(req, res) {
    const ipAddress = req.ip;

    try {
      const health = {
        status: 'healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        dependencies: {
          mongodb: 'unknown',
          kafka: 'unknown',
        },
      };

      // Check MongoDB
      health.dependencies.mongodb =
        mongoose.connection.readyState === 1 ? 'healthy' : 'unhealthy';

      // Check Kafka
      const kafka = new Kafka(kafkaConfig);
      const admin = kafka.admin();
      await admin.connect();
      await admin.disconnect();
      health.dependencies.kafka = 'healthy';

      LoggerUtil.info('Health check successful', { ipAddress });

      return res.status(200).json(ResponseUtil.success(health, 'Service is healthy'));
    } catch (error) {
      LoggerUtil.error('Health check failed', { error: error.message, ipAddress });
      return res.status(503).json(
        ResponseUtil.error('Service unhealthy', 503, [error.message])
      );
    }
  }

  // Detailed dependency check
  static async dependencyCheck(req, res) {
    const ipAddress = req.ip;

    try {
      const dependencies = {
        mongodb: { status: 'unknown', details: {} },
        kafka: { status: 'unknown', details: {} },
      };

      // MongoDB details
      dependencies.mongodb.status =
        mongoose.connection.readyState === 1 ? 'healthy' : 'unhealthy';
      dependencies.mongodb.details = {
        host: mongoose.connection.host,
        port: mongoose.connection.port,
        dbName: mongoose.connection.name,
      };

      // Kafka details
      const kafka = new Kafka(kafkaConfig);
      const admin = kafka.admin();
      await admin.connect();
      const topics = await admin.listTopics();
      dependencies.kafka.status = 'healthy';
      dependencies.kafka.details = { brokers: kafkaConfig.brokers, topics };
      await admin.disconnect();

      LoggerUtil.info('Dependency check successful', { ipAddress });

      return res.status(200).json(ResponseUtil.success(dependencies, 'Dependencies are healthy'));
    } catch (error) {
      LoggerUtil.error('Dependency check failed', { error: error.message, ipAddress });
      return res.status(503).json(
        ResponseUtil.error('Dependency check failed', 503, [error.message])
      );
    }
  }
}

export default HealthController;