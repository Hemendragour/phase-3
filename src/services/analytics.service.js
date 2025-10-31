 
// /**
//  * analytics.service.js
//  * Professional-level analytics service for auth-service-phase3-kafka
//  * Tracks basic metrics for login attempts, sessions, and devices
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// // import Redis from 'ioredis';
// // import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { LoginAttempt, Session, Device, AuditLog } from '../models/index.js';

// class AnalyticsService {
//   // Track login metrics
//   static async trackLoginMetrics(userId, ipAddress, deviceId, success) {
//     try {
//       const cacheKey = `analytics:login:${userId}:${new Date().toISOString().slice(0, 10)}`;
//       // const metrics = JSON.parse((await redisClient.get(cacheKey)) || '{}');

//       metrics.totalAttempts = (metrics.totalAttempts || 0) + 1;
//       metrics.successful = success ? (metrics.successful || 0) + 1 : metrics.successful || 0;
//       metrics.failed = success ? metrics.failed || 0 : (metrics.failed || 0) + 1;

//       // await redisClient.setex(cacheKey, 24 * 60 * 60, JSON.stringify(metrics));

//       await AuditLog.logAction({
//         userId,
//         action: 'LOGIN_METRICS_TRACKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { deviceId, success },
//       });

//       userEmitter.emit('analytics:login_tracked', {
//         userId,
//         success,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Login metrics tracking failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get login analytics
//   static async getLoginAnalytics(userId, { startDate, endDate } = {}) {
//     try {
//       const query = { userId };
//       if (startDate || endDate) {
//         query.createdAt = {};
//         if (startDate) query.createdAt.$gte = new Date(startDate);
//         if (endDate) query.createdAt.$lte = new Date(endDate);
//       }

//       const attempts = await LoginAttempt.aggregate([
//         { $match: query },
//         {
//           $group: {
//             _id: {
//               date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
//               status: '$status',
//             },
//             count: { $sum: 1 },
//           },
//         },
//         {
//           $group: {
//             _id: '$_id.date',
//             metrics: {
//               $push: {
//                 status: '$_id.status',
//                 count: '$count',
//               },
//             },
//           },
//         },
//         { $sort: { _id: 1 } },
//       ]);

//       return attempts.map((item) => ({
//         date: item._id,
//         total: item.metrics.reduce((sum, m) => sum + m.count, 0),
//         successful: item.metrics.find((m) => m.status === 'success')?.count || 0,
//         failed: item.metrics.find((m) => m.status === 'failed')?.count || 0,
//         blocked: item.metrics.find((m) => m.status === 'blocked')?.count || 0,
//       }));
//     } catch (error) {
//       logger.error('Login analytics retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get session analytics
//   static async getSessionAnalytics(userId, { startDate, endDate } = {}) {
//     try {
//       const query = { userId, isActive: true };
//       if (startDate || endDate) {
//         query.createdAt = {};
//         if (startDate) query.createdAt.$gte = new Date(startDate);
//         if (endDate) query.createdAt.$lte = new Date(endDate);
//       }

//       const sessions = await Session.aggregate([
//         { $match: query },
//         {
//           $group: {
//             _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
//             activeSessions: { $sum: 1 },
//             totalDuration: { $sum: { $subtract: ['$lastAccessedAt', '$createdAt'] } },
//           },
//         },
//         { $sort: { _id: 1 } },
//       ]);

//       return sessions.map((item) => ({
//         date: item._id,
//         activeSessions: item.activeSessions,
//         avgSessionDuration: item.activeSessions ? item.totalDuration / item.activeSessions / 1000 / 60 : 0, // minutes
//       }));
//     } catch (error) {
//       logger.error('Session analytics retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get device analytics
//   static async getDeviceAnalytics(userId, { startDate, endDate } = {}) {
//     try {
//       const query = { userId, isActive: true };
//       if (startDate || endDate) {
//         query.registeredAt = {};
//         if (startDate) query.registeredAt.$gte = new Date(startDate);
//         if (endDate) query.registeredAt.$lte = new Date(endDate);
//       }

//       const devices = await Device.aggregate([
//         { $match: query },
//         {
//           $group: {
//             _id: '$deviceType',
//             count: { $sum: 1 },
//             trusted: { $sum: { $cond: [{ $eq: ['$trustLevel', 'trusted'] }, 1, 0] } },
//           },
//         },
//       ]);

//       return devices.map((item) => ({
//         deviceType: item._id,
//         count: item.count,
//         trusted: item.trusted,
//       }));
//     } catch (error) {
//       logger.error('Device analytics retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default AnalyticsService;
 


/**
 * analytics.service.js
 * Professional-level analytics service for auth-service-phase3-kafka
 * Tracks basic metrics for login attempts, sessions, and devices
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { LoginAttempt, Session, Device, AuditLog } from '../models/index.js';

class AnalyticsService {
  // Track login metrics (simplified — removed Redis cache)
  static async trackLoginMetrics(userId, ipAddress, deviceId, success) {
    try {
      // Previously cached Redis login metrics removed
      // Now only logs and emits audit events

      await AuditLog.logAction({
        userId,
        action: 'LOGIN_METRICS_TRACKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { deviceId, success },
      });

      userEmitter.emit('analytics:login_tracked', {
        userId,
        success,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Login metrics tracking failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get login analytics from MongoDB aggregation
  static async getLoginAnalytics(userId, { startDate, endDate } = {}) {
    try {
      const query = { userId };
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const attempts = await LoginAttempt.aggregate([
        { $match: query },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              status: '$status',
            },
            count: { $sum: 1 },
          },
        },
        {
          $group: {
            _id: '$_id.date',
            metrics: {
              $push: {
                status: '$_id.status',
                count: '$count',
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      return attempts.map((item) => ({
        date: item._id,
        total: item.metrics.reduce((sum, m) => sum + m.count, 0),
        successful: item.metrics.find((m) => m.status === 'success')?.count || 0,
        failed: item.metrics.find((m) => m.status === 'failed')?.count || 0,
        blocked: item.metrics.find((m) => m.status === 'blocked')?.count || 0,
      }));
    } catch (error) {
      logger.error('Login analytics retrieval failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get session analytics (duration & count per day)
  static async getSessionAnalytics(userId, { startDate, endDate } = {}) {
    try {
      const query = { userId, isActive: true };
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const sessions = await Session.aggregate([
        { $match: query },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            activeSessions: { $sum: 1 },
            totalDuration: { $sum: { $subtract: ['$lastAccessedAt', '$createdAt'] } },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      return sessions.map((item) => ({
        date: item._id,
        activeSessions: item.activeSessions,
        avgSessionDuration: item.activeSessions
          ? item.totalDuration / item.activeSessions / 1000 / 60
          : 0, // minutes
      }));
    } catch (error) {
      logger.error('Session analytics retrieval failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get device analytics by type and trust level
  static async getDeviceAnalytics(userId, { startDate, endDate } = {}) {
    try {
      const query = { userId, isActive: true };
      if (startDate || endDate) {
        query.registeredAt = {};
        if (startDate) query.registeredAt.$gte = new Date(startDate);
        if (endDate) query.registeredAt.$lte = new Date(endDate);
      }

      const devices = await Device.aggregate([
        { $match: query },
        {
          $group: {
            _id: '$deviceType',
            count: { $sum: 1 },
            trusted: { $sum: { $cond: [{ $eq: ['$trustLevel', 'trusted'] }, 1, 0] } },
          },
        },
      ]);

      return devices.map((item) => ({
        deviceType: item._id,
        count: item.count,
        trusted: item.trusted,
      }));
    } catch (error) {
      logger.error('Device analytics retrieval failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default AnalyticsService;
