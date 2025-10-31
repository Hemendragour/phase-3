
// /**
//  * LoginAttempt.js
//  * Professional-level model for tracking login attempts in auth-service-phase3-kafka
//  * Supports brute-force detection, lockout, and risk scoring (NIST 800-63B, OWASP)
//  */

// import mongoose from 'mongoose';
// import validator from 'validator';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import AuditLog from './AuditLog.js';
// import User from './User.js';
// import Device from './Device.js';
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

// // Login Attempt Schema
// const LoginAttemptSchema = new mongoose.Schema(
//   {
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: [true, 'User ID is required'],
//       index: true,
//     },
//     ipAddress: {
//       type: String,
//       required: [true, 'IP address is required'],
//       validate: [validator.isIP, 'Invalid IP address'],
//     },
//     userAgent: String,
//     deviceId: {
//       type: String, // Reference to Device.deviceId
//       index: true,
//     },
//     attemptType: {
//       type: String,
//       enum: ['login', 'password_reset', 'two_factor'],
//       required: true,
//       default: 'login',
//     },
//     status: {
//       type: String,
//       enum: ['success', 'failed', 'blocked'],
//       required: true,
//       index: true,
//     },
//     failureReason: {
//       type: String,
//       enum: [
//         'invalid_credentials',
//         'account_locked',
//         'account_disabled',
//         'invalid_2fa',
//         'rate_limited',
//       ],
//     },
//     riskScore: {
//       type: Number,
//       min: 0,
//       max: 100,
//       default: 0,
//     },
//     suspiciousFactors: [
//       {
//         factor: {
//           type: String,
//           enum: ['unusual_location', 'new_device', 'rapid_attempts', 'known_bad_ip'],
//         },
//         severity: {
//           type: String,
//           enum: ['low', 'medium', 'high'],
//           default: 'low',
//         },
//       },
//     ],
//     sessionId: String,
//     metadata: {
//       type: Map,
//       of: mongoose.Schema.Types.Mixed,
//     },
//     expiresAt: {
//       type: Date,
//       required: true,
//       index: { expireAfterSeconds: 0 },
//       default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90-day TTL
//     },
//   },
//   {
//     timestamps: { createdAt: 'attemptedAt' },
//     collection: 'login_attempts',
//     shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
//   }
// );

// // Optimized indexes
// LoginAttemptSchema.index({ userId: 1, attemptedAt: -1 });
// LoginAttemptSchema.index({ ipAddress: 1, status: 1 });

// // Cache key generator
// LoginAttemptSchema.statics.getCacheKey = function (userId) {
//   return `login_attempt:${userId}`;
// };

// // Record login attempt
// LoginAttemptSchema.statics.recordAttempt = async function (
//   userId,
//   ipAddress,
//   attemptType,
//   status,
//   options = {}
// ) {
//   try {
//     const { userAgent, deviceId, failureReason, metadata = {} } = options;

//     // Fetch user profile for additional data
//     const profile = await UserProfile.findByUserIdCached(userId, { skipCache: false });
//     if (!profile && status !== 'failed') {
//       throw new Error('User profile not found');
//     }

//     // Validate device if provided
//     if (deviceId) {
//       const device = await Device.validateDevice(deviceId);
//       if (!device) throw new Error('Invalid device');
//     }

//     // Rate limiting via Redis
//     const rateLimitKey = `rate_limit:login:${userId}:${ipAddress}`;
//     const attemptCount = await redisClient.incr(rateLimitKey);
//     if (attemptCount === 1) await redisClient.expire(rateLimitKey, 900); // 15-minute TTL

//     let isBlocked = false;
//     if (attemptCount > 5 && status === 'failed') {
//       isBlocked = true;
//       await User.lockAccount(userId, 'too_many_attempts');
//       await redisClient.setex(`block:${userId}`, 1800, 'locked'); // 30-minute block
//       userEmitter.emit('account:locked', {
//         userId,
//         reason: 'too_many_attempts',
//         ipAddress,
//         timestamp: new Date(),
//       });
//     }

//     // Calculate risk score
//     let riskScore = 0;
//     const suspiciousFactors = [];
//     if (status === 'failed') riskScore += 10;
//     if (attemptCount > 3) {
//       riskScore += Math.min(attemptCount * 5, 30);
//       suspiciousFactors.push({ factor: 'rapid_attempts', severity: 'medium' });
//     }
//     if (metadata.isProxy || metadata.isVpn) {
//       riskScore += 20;
//       suspiciousFactors.push({ factor: 'known_bad_ip', severity: 'high' });
//     }
//     if (deviceId && !(await Device.findOne({ deviceId, userId }))) {
//       riskScore += 15;
//       suspiciousFactors.push({ factor: 'new_device', severity: 'medium' });
//     }
//     riskScore = Math.min(riskScore, 100);

//     const attempt = new this({
//       userId,
//       ipAddress,
//       userAgent,
//       deviceId,
//       attemptType,
//       status,
//       failureReason: status === 'failed' ? failureReason : undefined,
//       riskScore,
//       suspiciousFactors,
//       metadata,
//       sessionId: options.sessionId,
//     });

//     await attempt.save();
//     await redisClient.del(this.getCacheKey(userId));

//     await AuditLog.logAction({
//       userId,
//       action: status === 'success' ? 'USER_LOGIN' : 'FAILED_LOGIN_ATTEMPT',
//       ipAddress,
//       userAgent,
//       status: status === 'success' ? 'SUCCESS' : 'FAILURE',
//       severity: riskScore >= 70 ? 'HIGH' : 'LOW',
//       metadata: { attemptType, failureReason, riskScore },
//     });

//     userEmitter.emit(`login:${status}`, {
//       userId,
//       ipAddress,
//       attemptType,
//       status,
//       riskScore,
//       timestamp: new Date(),
//     });

//     if (isBlocked) throw new Error('Account locked due to too many attempts');

//     return attempt;
//   } catch (error) {
//     logger.error('Login attempt recording failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Check if blocked
// LoginAttemptSchema.statics.isBlocked = async function (userId, ipAddress) {
//   try {
//     const blockKey = `block:${userId}`;
//     const isBlocked = await redisClient.get(blockKey);
//     if (isBlocked) return true;

//     const recentAttempts = await this.countDocuments({
//       userId,
//       ipAddress,
//       status: 'failed',
//       attemptedAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
//     });
//     return recentAttempts >= 5;
//   } catch (error) {
//     logger.error('Block check failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Get recent attempts
// LoginAttemptSchema.statics.getRecentAttempts = async function (userId, { limit = 10 } = {}) {
//   try {
//     const cacheKey = this.getCacheKey(userId) + ':recent';
//     const cached = await redisClient.get(cacheKey);
//     if (cached) return JSON.parse(cached);

//     const attempts = await this.find({ userId })
//       .sort({ attemptedAt: -1 })
//       .limit(limit)
//       .lean();

//     const sanitized = attempts.map((attempt) => ({
//       id: attempt._id,
//       ipAddress: attempt.ipAddress,
//       attemptType: attempt.attemptType,
//       status: attempt.status,
//       failureReason: attempt.failureReason,
//       riskScore: attempt.riskScore,
//       attemptedAt: attempt.attemptedAt,
//     }));

//     await redisClient.setex(cacheKey, 900, JSON.stringify(sanitized));
//     return sanitized;
//   } catch (error) {
//     logger.error('Recent attempts retrieval failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Get suspicious activity
// LoginAttemptSchema.statics.getSuspiciousActivity = async function ({ timeframeHours = 24, limit = 100 } = {}) {
//   try {
//     const since = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
//     return await this.aggregate([
//       {
//         $match: {
//           attemptedAt: { $gte: since },
//           $or: [{ riskScore: { $gte: 50 } }, { status: 'blocked' }],
//         },
//       },
//       {
//         $group: {
//           _id: { userId: '$userId', ipAddress: '$ipAddress' },
//           totalAttempts: { $sum: 1 },
//           maxRiskScore: { $max: '$riskScore' },
//           lastAttempt: { $max: '$attemptedAt' },
//           factors: { $addToSet: '$suspiciousFactors.factor' },
//         },
//       },
//       { $sort: { maxRiskScore: -1, totalAttempts: -1 } },
//       { $limit: limit },
//     ]);
//   } catch (error) {
//     logger.error('Suspicious activity retrieval failed', { error: error.message });
//     throw error;
//   }
// };

// const LoginAttempt = mongoose.model('LoginAttempt', LoginAttemptSchema);

// export default LoginAttempt;



// /**
//  * LoginAttempt.js
//  * Professional-level model for tracking login attempts in auth-service-phase3-kafka
//  * Supports brute-force detection, lockout, and risk scoring (NIST 800-63B, OWASP)
//  */

import mongoose from 'mongoose';
import validator from 'validator';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import AuditLog from './AuditLog.js';
import User from './User.js';
import Device from './Device.js';
import UserProfile from './UserProfile.js';

// Login Attempt Schema
const LoginAttemptSchema = new mongoose.Schema(
  {
    userId: {
      type: String, // Reference to User.userId (UUID string)
      required: [true, 'User ID is required'],
      index: true,
    },
    ipAddress: {
      type: String,
      required: [true, 'IP address is required'],
      validate: [validator.isIP, 'Invalid IP address'],
    },
    userAgent: String,
    deviceId: {
      type: String, // Reference to Device.deviceId
      index: true,
    },
    attemptType: {
      type: String,
      enum: ['login', 'password_reset', 'two_factor'],
      required: true,
      default: 'login',
    },
    status: {
      type: String,
      enum: ['success', 'failed', 'blocked'],
      required: true,
      index: true,
    },
    failureReason: {
      type: String,
      enum: [
        'invalid_credentials',
        'account_locked',
        'account_disabled',
        'invalid_2fa',
        'rate_limited',
      ],
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    suspiciousFactors: [
      {
        factor: {
          type: String,
          enum: ['unusual_location', 'new_device', 'rapid_attempts', 'known_bad_ip'],
        },
        severity: {
          type: String,
          enum: ['low', 'medium', 'high'],
          default: 'low',
        },
      },
    ],
    sessionId: String,
    metadata: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90-day TTL
    },
  },
  {
    timestamps: { createdAt: 'attemptedAt' },
    collection: 'login_attempts',
    shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
  }
);

// Optimized indexes
LoginAttemptSchema.index({ userId: 1, attemptedAt: -1 });
LoginAttemptSchema.index({ ipAddress: 1, status: 1 });

// Record login attempt
LoginAttemptSchema.statics.recordAttempt = async function (
  userId,
  ipAddress,
  attemptType,
  status,
  options = {}
) {
  try {
    const { userAgent, deviceId, failureReason, metadata = {} } = options;

    // Fetch user profile for additional data
    const profile = await UserProfile.findByUserIdCached(userId, { skipCache: false });
    if (!profile && status !== 'failed') {
      throw new Error('User profile not found');
    }

    // Validate device if provided
    if (deviceId) {
      const device = await Device.validateDevice(deviceId);
      if (!device) throw new Error('Invalid device');
    }

    // Rate limiting via MongoDB
    const recentAttempts = await this.countDocuments({
      userId,
      ipAddress,
      status: 'failed',
      attemptedAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
    });

    let isBlocked = false;
    if (recentAttempts >= 5 && status === 'failed') {
      isBlocked = true;
      await User.lockAccount(userId, 'too_many_attempts');
      userEmitter.emit('account:locked', {
        userId,
        reason: 'too_many_attempts',
        ipAddress,
        timestamp: new Date(),
      });
    }

    // Calculate risk score
    let riskScore = 0;
    const suspiciousFactors = [];
    if (status === 'failed') riskScore += 10;
    if (recentAttempts > 3) {
      riskScore += Math.min(recentAttempts * 5, 30);
      suspiciousFactors.push({ factor: 'rapid_attempts', severity: 'medium' });
    }
    if (metadata.isProxy || metadata.isVpn) {
      riskScore += 20;
      suspiciousFactors.push({ factor: 'known_bad_ip', severity: 'high' });
    }
    if (deviceId && !(await Device.findOne({ deviceId, userId }))) {
      riskScore += 15;
      suspiciousFactors.push({ factor: 'new_device', severity: 'medium' });
    }
    riskScore = Math.min(riskScore, 100);

    const attempt = new this({
      userId,
      ipAddress,
      userAgent,
      deviceId,
      attemptType,
      status,
      failureReason: status === 'failed' ? failureReason : undefined,
      riskScore,
      suspiciousFactors,
      metadata,
      sessionId: options.sessionId,
    });

    await attempt.save();

    await AuditLog.logAction({
      userId,
      action: status === 'success' ? 'USER_LOGIN' : 'FAILED_LOGIN_ATTEMPT',
      ipAddress,
      userAgent,
      status: status === 'success' ? 'SUCCESS' : 'FAILURE',
      severity: riskScore >= 70 ? 'HIGH' : 'LOW',
      metadata: { attemptType, failureReason, riskScore },
    });

    userEmitter.emit(`login:${status}`, {
      userId,
      ipAddress,
      attemptType,
      status,
      riskScore,
      timestamp: new Date(),
    });

    if (isBlocked) throw new Error('Account locked due to too many attempts');

    return attempt;
  } catch (error) {
    logger.error('Login attempt recording failed', { error: error.message, userId });
    throw error;
  }
};

// Check if blocked
LoginAttemptSchema.statics.isBlocked = async function (userId, ipAddress) {
  try {
    const recentAttempts = await this.countDocuments({
      userId,
      ipAddress,
      status: 'failed',
      attemptedAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
    });
    return recentAttempts >= 5;
  } catch (error) {
    logger.error('Block check failed', { error: error.message, userId });
    throw error;
  }
};

// Get recent attempts
LoginAttemptSchema.statics.getRecentAttempts = async function (userId, { limit = 10 } = {}) {
  try {
    const attempts = await this.find({ userId })
      .sort({ attemptedAt: -1 })
      .limit(limit)
      .lean();

    const sanitized = attempts.map((attempt) => ({
      id: attempt._id,
      ipAddress: attempt.ipAddress,
      attemptType: attempt.attemptType,
      status: attempt.status,
      failureReason: attempt.failureReason,
      riskScore: attempt.riskScore,
      attemptedAt: attempt.attemptedAt,
    }));

    return sanitized;
  } catch (error) {
    logger.error('Recent attempts retrieval failed', { error: error.message, userId });
    throw error;
  }
};

// Get suspicious activity
LoginAttemptSchema.statics.getSuspiciousActivity = async function ({ timeframeHours = 24, limit = 100 } = {}) {
  try {
    const since = new Date(Date.now() - timeframeHours * 60 * 60 * 1000);
    return await this.aggregate([
      {
        $match: {
          attemptedAt: { $gte: since },
          $or: [{ riskScore: { $gte: 50 } }, { status: 'blocked' }],
        },
      },
      {
        $group: {
          _id: { userId: '$userId', ipAddress: '$ipAddress' },
          totalAttempts: { $sum: 1 },
          maxRiskScore: { $max: '$riskScore' },
          lastAttempt: { $max: '$attemptedAt' },
          factors: { $addToSet: '$suspiciousFactors.factor' },
        },
      },
      { $sort: { maxRiskScore: -1, totalAttempts: -1 } },
      { $limit: limit },
    ]);
  } catch (error) {
    logger.error('Suspicious activity retrieval failed', { error: error.message });
    throw error;
  }
};

const LoginAttempt = mongoose.model('LoginAttempt', LoginAttemptSchema);

export default LoginAttempt;