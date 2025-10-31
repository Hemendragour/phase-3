// // src/models/AuditLog.js
// import mongoose from 'mongoose';
// import validator from 'validator';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import UserProfile from './UserProfile.js';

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

// // Audit Log Schema
// const auditLogSchema = new mongoose.Schema(
//   {
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: true,
//       index: true,
//     },
//     userEmail: String,
//     userName: String,
//     action: {
//       type: String,
//       required: true,
//       enum: [
//         'USER_LOGIN',
//         'USER_LOGOUT',
//         'USER_UPDATE',
//         'PASSWORD_CHANGE',
//         'PASSWORD_RESET_REQUEST',
//         'TWO_FACTOR_ENABLED',
//         'TWO_FACTOR_DISABLED',
//         'ACCOUNT_LOCKED',
//         'FAILED_LOGIN_ATTEMPT',
//         'SUSPICIOUS_ACTIVITY',
//       ],
//       index: true,
//     },
//     resourceType: {
//       type: String,
//       enum: ['USER', 'PROFILE', 'SESSION', 'MFA', 'REFRESH_TOKEN'],
//     },
//     resourceId: String,
//     ipAddress: {
//       type: String,
//       required: true,
//       validate: [validator.isIP, 'Invalid IP address'],
//     },
//     userAgent: String,
//     device: {
//       type: { type: String, enum: ['desktop', 'mobile', 'tablet'] },
//       browser: String,
//       os: String,
//     },
//     location: {
//       country: String,
//       city: String,
//       timezone: String,
//     },
//     status: {
//       type: String,
//       enum: ['SUCCESS', 'FAILURE', 'WARNING'],
//       required: true,
//     },
//     severity: {
//       type: String,
//       enum: ['LOW', 'MEDIUM', 'HIGH'],
//       default: 'LOW',
//       index: true,
//     },
//     suspicious: {
//       type: Boolean,
//       default: false,
//     },
//     sessionId: String,
//     metadata: {
//       type: Map,
//       of: mongoose.Schema.Types.Mixed,
//     },
//     retentionDate: {
//       type: Date,
//       index: { expireAfterSeconds: 0 },
//     },
//   },
//   {
//     timestamps: { createdAt: 'timestamp' },
//     collection: 'audit_logs',
//     shardKey: { userId: 'hashed' },
//   }
// );

// // Optimized indexes
// auditLogSchema.index({ userId: 1, timestamp: -1 });
// auditLogSchema.index({ action: 1, severity: 1 });

// // Cache key generator
// auditLogSchema.statics.getCacheKey = function (userId, type = 'activity') {
//   return `audit:${type}:${userId}`;
// };

// // Log action
// auditLogSchema.statics.logAction = async function (data) {
//   try {
//     // Fetch user profile for email/name
//     const profile = await UserProfile.findByUserIdCached(data.userId, { skipCache: false });
//     if (profile) {
//       data.userEmail = profile.contact?.email;
//       data.userName = profile.displayName;
//     }

//     // Set retention date
//     const retentionDays = {
//       SUSPICIOUS_ACTIVITY: 730, // 2 years
//       FAILED_LOGIN_ATTEMPT: 365, // 1 year
//       PASSWORD_CHANGE: 365,
//     };
//     data.retentionDate = new Date(
//       Date.now() + (retentionDays[data.action] || 90) * 24 * 60 * 60 * 1000
//     );

//     const log = new this(data);
//     await log.save();

//     // Check for suspicious patterns
//     if (data.action === 'FAILED_LOGIN_ATTEMPT') {
//       const recentFailures = await this.countDocuments({
//         userId: data.userId,
//         action: 'FAILED_LOGIN_ATTEMPT',
//         timestamp: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
//       });
//       if (recentFailures >= 5) {
//         log.suspicious = true;
//         log.severity = 'HIGH';
//         await log.save();
//         userEmitter.emit('audit:suspicious', {
//           userId: data.userId,
//           action: data.action,
//           logId: log._id,
//           timestamp: new Date(),
//         });
//       }
//     }

//     // Clear cache for recent activity
//     await redisClient.del(this.getCacheKey(data.userId));

//     if (log.severity === 'HIGH') {
//       userEmitter.emit('audit:high_severity', {
//         logId: log._id,
//         userId: data.userId,
//         action: data.action,
//         timestamp: new Date(),
//       });
//     }

//     return log;
//   } catch (error) {
//     logger.error('Audit log creation failed', { error: error.message });
//     throw error;
//   }
// };

// // Get recent activity
// auditLogSchema.statics.getRecentActivity = async function (userId, { limit = 50 } = {}) {
//   try {
//     const cacheKey = this.getCacheKey(userId);
//     const cached = await redisClient.get(cacheKey);
//     if (cached) return JSON.parse(cached);

//     const logs = await this.find({ userId })
//       .sort({ timestamp: -1 })
//       .limit(limit)
//       .lean();

//     await redisClient.setex(cacheKey, 3600, JSON.stringify(logs));
//     return logs;
//   } catch (error) {
//     logger.error('Recent activity retrieval failed', { error: error.message });
//     throw error;
//   }
// };

// // Get suspicious activity
// auditLogSchema.statics.getSuspiciousActivity = async function ({ timeframeHours = 24, limit = 100 } = {}) {
//   try {
//     const since = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
//     return await this.find({
//       $or: [{ suspicious: true }, { severity: 'HIGH' }],
//       timestamp: { $gte: since },
//     })
//       .sort({ timestamp: -1 })
//       .limit(limit)
//       .lean();
//   } catch (error) {
//     logger.error('Suspicious activity retrieval failed', { error: error.message });
//     throw error;
//   }
// };

// const AuditLog = mongoose.model('AuditLog', auditLogSchema);

// export default AuditLog;


// src/models/AuditLog.js
import mongoose from 'mongoose';
import validator from 'validator';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import UserProfile from './UserProfile.js';

// Audit Log Schema
const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: String, // Reference to User.userId (UUID string)
      required: true,
      index: true,
    },
    userEmail: String,
    userName: String,
    action: {
      type: String,
      required: true,
      enum: [
        'USER_LOGIN',
        'USER_LOGOUT',
        'USER_UPDATE',
        'PASSWORD_CHANGE',
        'PASSWORD_RESET_REQUEST',
        'TWO_FACTOR_ENABLED',
        'TWO_FACTOR_DISABLED',
        'ACCOUNT_LOCKED',
        'FAILED_LOGIN_ATTEMPT',
        'SUSPICIOUS_ACTIVITY',
      ],
      index: true,
    },
    resourceType: {
      type: String,
      enum: ['USER', 'PROFILE', 'SESSION', 'MFA', 'REFRESH_TOKEN'],
    },
    resourceId: String,
    ipAddress: {
      type: String,
      required: true,
      validate: [validator.isIP, 'Invalid IP address'],
    },
    userAgent: String,
    device: {
      type: { type: String, enum: ['desktop', 'mobile', 'tablet'] },
      browser: String,
      os: String,
    },
    location: {
      country: String,
      city: String,
      timezone: String,
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILURE', 'WARNING'],
      required: true,
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH'],
      default: 'LOW',
      index: true,
    },
    suspicious: {
      type: Boolean,
      default: false,
    },
    sessionId: String,
    metadata: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
    },
    retentionDate: {
      type: Date,
      index: { expireAfterSeconds: 0 },
    },
  },
  {
    timestamps: { createdAt: 'timestamp' },
    collection: 'audit_logs',
    shardKey: { userId: 'hashed' },
  }
);

// Optimized indexes
auditLogSchema.index({ userId: 1, timestamp: -1 });
auditLogSchema.index({ action: 1, severity: 1 });

// Log action
auditLogSchema.statics.logAction = async function (data) {
  try {
    // Fetch user profile for email/name
    const profile = await UserProfile.findByUserIdCached(data.userId, { skipCache: false });
    if (profile) {
      data.userEmail = profile.contact?.email;
      data.userName = profile.displayName;
    }

    // Set retention date
    const retentionDays = {
      SUSPICIOUS_ACTIVITY: 730, // 2 years
      FAILED_LOGIN_ATTEMPT: 365, // 1 year
      PASSWORD_CHANGE: 365,
    };
    data.retentionDate = new Date(
      Date.now() + (retentionDays[data.action] || 90) * 24 * 60 * 60 * 1000
    );

    const log = new this(data);
    await log.save();

    // Check for suspicious patterns
    if (data.action === 'FAILED_LOGIN_ATTEMPT') {
      const recentFailures = await this.countDocuments({
        userId: data.userId,
        action: 'FAILED_LOGIN_ATTEMPT',
        timestamp: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
      });
      if (recentFailures >= 5) {
        log.suspicious = true;
        log.severity = 'HIGH';
        await log.save();
        userEmitter.emit('audit:suspicious', {
          userId: data.userId,
          action: data.action,
          logId: log._id,
          timestamp: new Date(),
        });
      }
    }

    if (log.severity === 'HIGH') {
      userEmitter.emit('audit:high_severity', {
        logId: log._id,
        userId: data.userId,
        action: data.action,
        timestamp: new Date(),
      });
    }

    return log;
  } catch (error) {
    logger.error('Audit log creation failed', { error: error.message });
    throw error;
  }
};

// Get recent activity
auditLogSchema.statics.getRecentActivity = async function (userId, { limit = 50 } = {}) {
  try {
    const logs = await this.find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();

    return logs;
  } catch (error) {
    logger.error('Recent activity retrieval failed', { error: error.message });
    throw error;
  }
};

// Get suspicious activity
auditLogSchema.statics.getSuspiciousActivity = async function ({ timeframeHours = 24, limit = 100 } = {}) {
  try {
    const since = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
    return await this.find({
      $or: [{ suspicious: true }, { severity: 'HIGH' }],
      timestamp: { $gte: since },
    })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();
  } catch (error) {
    logger.error('Suspicious activity retrieval failed', { error: error.message });
    throw error;
  }
};

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;