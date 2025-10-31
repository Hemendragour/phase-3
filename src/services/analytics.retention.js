 
// /**
//  * analytics.retention.js
//  * Professional-level data retention service for auth-service-phase3-kafka
//  * Manages retention policies for analytics and audit data
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// // import Redis from 'ioredis';
// // import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { AuditLog, LoginAttempt } from '../models/index.js';
// import retentionConfig from '../config/data/retention.config.js';

// class RetentionService {
//   // Purge old audit logs
//   static async purgeAuditLogs({ retentionDays = retentionConfig.auditRetentionDays, batchSize = 1000 } = {}) {
//     try {
//       const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
//       const result = await AuditLog.deleteMany({
//         createdAt: { $lt: cutoff },
//       }).limit(batchSize);

//       await AuditLog.logAction({
//         userId: null,
//         action: 'AUDIT_LOGS_PURGED',
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deletedCount: result.deletedCount, retentionDays },
//       });

//       userEmitter.emit('audit:purged', {
//         deletedCount: result.deletedCount,
//         retentionDays,
//         timestamp: new Date(),
//       });

//       return { success: true, deletedCount: result.deletedCount };
//     } catch (error) {
//       logger.error('Audit log purge failed', { error: error.message });
//       throw error;
//     }
//   }

//   // Purge old login attempts
//   static async purgeLoginAttempts({ retentionDays = retentionConfig.loginAttemptRetentionDays, batchSize = 1000 } = {}) {
//     try {
//       const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
//       const result = await LoginAttempt.deleteMany({
//         createdAt: { $lt: cutoff },
//       }).limit(batchSize);

//       await AuditLog.logAction({
//         userId: null,
//         action: 'LOGIN_ATTEMPTS_PURGED',
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deletedCount: result.deletedCount, retentionDays },
//       });

//       userEmitter.emit('login_attempts:purged', {
//         deletedCount: result.deletedCount,
//         retentionDays,
//         timestamp: new Date(),
//       });

//       return { success: true, deletedCount: result.deletedCount };
//     } catch (error) {
//       logger.error('Login attempts purge failed', { error: error.message });
//       throw error;
//     }
//   }

//   // Purge user-specific analytics data
//   static async purgeUserAnalytics(userId, ipAddress, { retentionDays = retentionConfig.analyticsRetentionDays } = {}) {
//     try {
//       const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
//       const [auditResult, loginResult] = await Promise.all([
//         AuditLog.deleteMany({ userId, createdAt: { $lt: cutoff } }),
//         LoginAttempt.deleteMany({ userId, createdAt: { $lt: cutoff } }),
//       ]);

//       // await redisClient.del(`analytics:login:${userId}:*`);

//       await AuditLog.logAction({
//         userId,
//         action: 'USER_ANALYTICS_PURGED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { auditDeleted: auditResult.deletedCount, loginDeleted: loginResult.deletedCount },
//       });

//       userEmitter.emit('analytics:purged', {
//         userId,
//         auditDeleted: auditResult.deletedCount,
//         loginDeleted: loginResult.deletedCount,
//         timestamp: new Date(),
//       });

//       return {
//         success: true,
//         auditDeleted: auditResult.deletedCount,
//         loginDeleted: loginResult.deletedCount,
//       };
//     } catch (error) {
//       logger.error('User analytics purge failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Schedule retention job (for cron/worker)
//   static async scheduleRetentionJob() {
//     try {
//       const [auditResult, loginResult] = await Promise.all([
//         this.purgeAuditLogs(),
//         this.purgeLoginAttempts(),
//       ]);

//       return {
//         success: true,
//         auditPurged: auditResult.deletedCount,
//         loginPurged: loginResult.deletedCount,
//       };
//     } catch (error) {
//       logger.error('Retention job failed', { error: error.message });
//       throw error;
//     }
//   }
// }

// export default RetentionService;
 


/**
 * analytics.retention.js
 * Professional-level data retention service for auth-service-phase3-kafka
 * Manages retention policies for analytics and audit data
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { AuditLog, LoginAttempt } from '../models/index.js';
import retentionConfig from '../config/data/retention.config.js';

class RetentionService {
  // Purge old audit logs
  static async purgeAuditLogs({ retentionDays = retentionConfig.auditRetentionDays, batchSize = 1000 } = {}) {
    try {
      const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      const result = await AuditLog.deleteMany({
        createdAt: { $lt: cutoff },
      }).limit(batchSize);

      await AuditLog.logAction({
        userId: null,
        action: 'AUDIT_LOGS_PURGED',
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { deletedCount: result.deletedCount, retentionDays },
      });

      userEmitter.emit('audit:purged', {
        deletedCount: result.deletedCount,
        retentionDays,
        timestamp: new Date(),
      });

      return { success: true, deletedCount: result.deletedCount };
    } catch (error) {
      logger.error('Audit log purge failed', { error: error.message });
      throw error;
    }
  }

  // Purge old login attempts
  static async purgeLoginAttempts({ retentionDays = retentionConfig.loginAttemptRetentionDays, batchSize = 1000 } = {}) {
    try {
      const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      const result = await LoginAttempt.deleteMany({
        createdAt: { $lt: cutoff },
      }).limit(batchSize);

      await AuditLog.logAction({
        userId: null,
        action: 'LOGIN_ATTEMPTS_PURGED',
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { deletedCount: result.deletedCount, retentionDays },
      });

      userEmitter.emit('login_attempts:purged', {
        deletedCount: result.deletedCount,
        retentionDays,
        timestamp: new Date(),
      });

      return { success: true, deletedCount: result.deletedCount };
    } catch (error) {
      logger.error('Login attempts purge failed', { error: error.message });
      throw error;
    }
  }

  // Purge user-specific analytics data
  static async purgeUserAnalytics(userId, ipAddress, { retentionDays = retentionConfig.analyticsRetentionDays } = {}) {
    try {
      const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
      const [auditResult, loginResult] = await Promise.all([
        AuditLog.deleteMany({ userId, createdAt: { $lt: cutoff } }),
        LoginAttempt.deleteMany({ userId, createdAt: { $lt: cutoff } }),
      ]);

      // Removed Redis analytics cleanup (commented line removed)

      await AuditLog.logAction({
        userId,
        action: 'USER_ANALYTICS_PURGED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { auditDeleted: auditResult.deletedCount, loginDeleted: loginResult.deletedCount },
      });

      userEmitter.emit('analytics:purged', {
        userId,
        auditDeleted: auditResult.deletedCount,
        loginDeleted: loginResult.deletedCount,
        timestamp: new Date(),
      });

      return {
        success: true,
        auditDeleted: auditResult.deletedCount,
        loginDeleted: loginResult.deletedCount,
      };
    } catch (error) {
      logger.error('User analytics purge failed', { error: error.message, userId });
      throw error;
    }
  }

  // Schedule retention job (for cron/worker)
  static async scheduleRetentionJob() {
    try {
      const [auditResult, loginResult] = await Promise.all([
        this.purgeAuditLogs(),
        this.purgeLoginAttempts(),
      ]);

      return {
        success: true,
        auditPurged: auditResult.deletedCount,
        loginPurged: loginResult.deletedCount,
      };
    } catch (error) {
      logger.error('Retention job failed', { error: error.message });
      throw error;
    }
  }
}

export default RetentionService;
