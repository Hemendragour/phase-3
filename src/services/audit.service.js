
// /**
//  * audit.service.js
//  * Professional-level audit logging service for auth-service-phase3-kafka
//  * Centralizes logging of all user and system actions
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// // import Redis from 'ioredis';
// // import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { AuditLog } from '../models/index.js';

// // Redis client
// // const redisClient = new Redis(redisConfig.clusterNodes, {
// //   redisOptions: {
// //     password: redisConfig.password,
// //     maxRetriesPerRequest: 10,
// //     retryStrategy: (times) => {
// //       const delay = Math.min(times * 100, 3000);
// //       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
// //       if (times > 10) {
// //         logger.error('Redis retry time exhausted');
// //         return null;
// //       }
// //       return delay;
// //     },
// //   },
// // });

// class AuditService {
//   // Log action
//   static async logAction({ userId, action, ipAddress, status, severity, metadata = {} }) {
//     try {
//       // Rate limit logging (100/min per user)
//       const rateLimitKey = `audit_rate:${userId || 'system'}`;
//       const logCount = await redisClient.incr(rateLimitKey);
//       if (logCount === 1) await redisClient.expire(rateLimitKey, 60);
//       if (logCount > 100) throw new Error('Audit log rate limit exceeded');

//       const auditLog = new AuditLog({
//         userId,
//         action,
//         ipAddress,
//         status,
//         severity,
//         metadata,
//       });
//       await auditLog.save();

//       userEmitter.emit('audit:logged', {
//         userId,
//         action,
//         status,
//         severity,
//         timestamp: new Date(),
//       });

//       return { success: true, logId: auditLog._id };
//     } catch (error) {
//       logger.error('Audit logging failed', { error: error.message, userId, action });
//       throw error;
//     }
//   }

//   // Get user audit logs
//   static async getUserAuditLogs(userId, { limit = 50, action, status, startDate, endDate } = {}) {
//     try {
//       const query = { userId };
//       if (action) query.action = action;
//       if (status) query.status = status;
//       if (startDate || endDate) {
//         query.createdAt = {};
//         if (startDate) query.createdAt.$gte = new Date(startDate);
//         if (endDate) query.createdAt.$lte = new Date(endDate);
//       }

//       const logs = await AuditLog.find(query)
//         .sort({ createdAt: -1 })
//         .limit(limit)
//         .lean();

//       return logs.map((log) => ({
//         logId: log._id,
//         userId: log.userId,
//         action: log.action,
//         ipAddress: log.ipAddress,
//         status: log.status,
//         severity: log.severity,
//         metadata: log.metadata,
//         createdAt: log.createdAt,
//       }));
//     } catch (error) {
//       logger.error('Audit log retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get system audit logs
//   static async getSystemAuditLogs({ limit = 50, action, status, startDate, endDate } = {}) {
//     try {
//       const query = { userId: null };
//       if (action) query.action = action;
//       if (status) query.status = status;
//       if (startDate || endDate) {
//         query.createdAt = {};
//         if (startDate) query.createdAt.$gte = new Date(startDate);
//         if (endDate) query.createdAt.$lte = new Date(endDate);
//       }

//       const logs = await AuditLog.find(query)
//         .sort({ createdAt: -1 })
//         .limit(limit)
//         .lean();

//       return logs.map((log) => ({
//         logId: log._id,
//         action: log.action,
//         ipAddress: log.ipAddress,
//         status: log.status,
//         severity: log.severity,
//         metadata: log.metadata,
//         createdAt: log.createdAt,
//       }));
//     } catch (error) {
//       logger.error('System audit log retrieval failed', { error: error.message });
//       throw error;
//     }
//   }
// }

// export default AuditService;




/**
 * audit.service.js
 * Professional-level audit logging service for auth-service-phase3-kafka
 * Centralizes logging of all user and system actions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { AuditLog } from '../models/index.js';

class AuditService {
  // Log action (no Redis rate limiting)
  static async logAction({ userId, action, ipAddress, status, severity, metadata = {} }) {
    try {
      // Redis-based rate limiting removed

      const auditLog = new AuditLog({
        userId,
        action,
        ipAddress,
        status,
        severity,
        metadata,
      });
      await auditLog.save();

      userEmitter.emit('audit:logged', {
        userId,
        action,
        status,
        severity,
        timestamp: new Date(),
      });

      return { success: true, logId: auditLog._id };
    } catch (error) {
      logger.error('Audit logging failed', { error: error.message, userId, action });
      throw error;
    }
  }

  // Get user audit logs
  static async getUserAuditLogs(userId, { limit = 50, action, status, startDate, endDate } = {}) {
    try {
      const query = { userId };
      if (action) query.action = action;
      if (status) query.status = status;
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const logs = await AuditLog.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return logs.map((log) => ({
        logId: log._id,
        userId: log.userId,
        action: log.action,
        ipAddress: log.ipAddress,
        status: log.status,
        severity: log.severity,
        metadata: log.metadata,
        createdAt: log.createdAt,
      }));
    } catch (error) {
      logger.error('Audit log retrieval failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get system audit logs (userId: null)
  static async getSystemAuditLogs({ limit = 50, action, status, startDate, endDate } = {}) {
    try {
      const query = { userId: null };
      if (action) query.action = action;
      if (status) query.status = status;
      if (startDate || endDate) {
        query.createdAt = {};
        if (startDate) query.createdAt.$gte = new Date(startDate);
        if (endDate) query.createdAt.$lte = new Date(endDate);
      }

      const logs = await AuditLog.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return logs.map((log) => ({
        logId: log._id,
        action: log.action,
        ipAddress: log.ipAddress,
        status: log.status,
        severity: log.severity,
        metadata: log.metadata,
        createdAt: log.createdAt,
      }));
    } catch (error) {
      logger.error('System audit log retrieval failed', { error: error.message });
      throw error;
    }
  }
}

export default AuditService;
