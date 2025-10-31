// // ```javascript
// /**
//  * Device.js
//  * Professional-level model for tracking user devices in auth-service-phase3-kafka
//  * Supports device validation, fingerprinting, and trust scoring (NIST 800-63B, OWASP)
//  */

// import mongoose from 'mongoose';
// import crypto from 'crypto';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import AuditLog from './AuditLog.js';
// import LoginAttempt from './LoginAttempt.js';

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

// // Device Schema
// const DeviceSchema = new mongoose.Schema(
//   {
//     deviceId: {
//       type: String,
//       required: [true, 'Device ID is required'],
//       unique: true,
//       default: () => crypto.randomBytes(16).toString('hex'),
//     },
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: [true, 'User ID is required'],
//       index: true,
//     },
//     fingerprintHash: {
//       type: String, // Hashed device fingerprint
//       required: [true, 'Fingerprint hash is required'],
//       index: true,
//       select: false,
//     },
//     deviceType: {
//       type: String,
//       enum: ['desktop', 'mobile', 'tablet', 'unknown'],
//       required: true,
//       default: 'unknown',
//     },
//     deviceName: {
//       type: String,
//       trim: true,
//       maxlength: 100,
//     },
//     os: String,
//     browser: String,
//     trustLevel: {
//       type: String,
//       enum: ['trusted', 'recognized', 'new', 'suspicious'],
//       default: 'new',
//       index: true,
//     },
//     riskScore: {
//       type: Number,
//       min: 0,
//       max: 100,
//       default: 0,
//     },
//     isActive: {
//       type: Boolean,
//       default: true,
//       index: true,
//     },
//     isVerified: {
//       type: Boolean,
//       default: false,
//     },
//     verifiedAt: Date,
//     lastSeenAt: {
//       type: Date,
//       default: Date.now,
//       required: true,
//     },
//     registeredAt: {
//       type: Date,
//       default: Date.now,
//       required: true,
//     },
//     revokedAt: Date,
//     revokedReason: {
//       type: String,
//       enum: ['user_request', 'security_breach', 'session_timeout'],
//     },
//     usageStats: {
//       totalSessions: { type: Number, default: 0 },
//       successfulLogins: { type: Number, default: 0 },
//       failedLogins: { type: Number, default: 0 },
//       lastSuccessfulLogin: Date,
//       lastFailedLogin: Date,
//     },
//     metadata: {
//       type: Map,
//       of: mongoose.Schema.Types.Mixed,
//     },
//   },
//   {
//     timestamps: true,
//     collection: 'devices',
//     shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
//   }
// );

// // Optimized indexes
// DeviceSchema.index({ userId: 1, isActive: 1 });
// DeviceSchema.index({ deviceId: 1, registeredAt: -1 });

// // Cache key generator
// DeviceSchema.statics.getCacheKey = function (deviceId) {
//   return `device:${deviceId}`;
// };

// // Generate fingerprint hash
// DeviceSchema.statics.generateFingerprintHash = function (deviceData) {
//   const components = [
//     deviceData.userAgent || '',
//     deviceData.screenResolution || '',
//     deviceData.timezone || '',
//     deviceData.language || '',
//     deviceData.platform || '',
//   ];
//   return crypto.createHash('sha256').update(components.join('|')).digest('hex');
// };

// // Register device
// DeviceSchema.statics.registerDevice = async function (userId, deviceData, options = {}) {
//   try {
//     const { deviceType, deviceName, os, browser, fingerprint, metadata = {} } = deviceData;

//     // Limit devices per user (max 10)
//     const deviceCount = await this.countDocuments({ userId, isActive: true });
//     if (deviceCount >= 10) {
//       const oldestDevice = await this.findOne({ userId, isActive: true }).sort({ registeredAt: 1 });
//       if (oldestDevice) await oldestDevice.revoke('session_timeout');
//     }

//     const fingerprintHash = this.generateFingerprintHash(deviceData);
//     let device = await this.findOne({ userId, fingerprintHash, isActive: true });

//     if (device) {
//       device.lastSeenAt = new Date();
//       device.deviceType = deviceType || device.deviceType;
//       device.deviceName = deviceName || device.deviceName;
//       device.os = os || device.os;
//       device.browser = browser || device.browser;
//       await device.save();
//       await redisClient.setex(this.getCacheKey(device.deviceId), 3600, JSON.stringify(device.toObject()));
//       return device;
//     }

//     device = new this({
//       userId,
//       deviceType,
//       deviceName,
//       os,
//       browser,
//       fingerprintHash,
//       isVerified: options.isVerified || false,
//       metadata,
//       trustLevel: options.isVerified ? 'trusted' : 'new',
//     });

//     await device.save();
//     await redisClient.setex(this.getCacheKey(device.deviceId), 3600, JSON.stringify(device.toObject()));

//     await AuditLog.logAction({
//       userId,
//       action: 'DEVICE_REGISTERED',
//       status: 'SUCCESS',
//       severity: 'LOW',
//       metadata: { deviceId: device.deviceId, deviceType },
//     });

//     userEmitter.emit('device:registered', {
//       userId,
//       deviceId: device.deviceId,
//       deviceType,
//       timestamp: new Date(),
//     });

//     return device;
//   } catch (error) {
//     logger.error('Device registration failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Validate device
// DeviceSchema.statics.validateDevice = async function (deviceId, fingerprint) {
//   try {
//     const cacheKey = this.getCacheKey(deviceId);
//     const cached = await redisClient.get(cacheKey);
//     if (cached) {
//       const device = JSON.parse(cached);
//       if (!device.isActive) throw new Error('Device is revoked');
//       if (fingerprint) {
//         const fingerprintHash = this.generateFingerprintHash({ userAgent: fingerprint });
//         if (fingerprintHash !== device.fingerprintHash) throw new Error('Device fingerprint mismatch');
//       }
//       return device;
//     }

//     const device = await this.findOne({ deviceId, isActive: true }).select('+fingerprintHash');
//     if (!device) throw new Error('Device not found or revoked');

//     if (fingerprint) {
//       const fingerprintHash = this.generateFingerprintHash({ userAgent: fingerprint });
//       if (fingerprintHash !== device.fingerprintHash) throw new Error('Device fingerprint mismatch');
//     }

//     device.lastSeenAt = new Date();
//     await device.save();
//     await redisClient.setex(cacheKey, 3600, JSON.stringify(device.toObject()));

//     return device;
//   } catch (error) {
//     logger.error('Device validation failed', { error: error.message, deviceId });
//     throw error;
//   }
// };

// // Revoke device
// DeviceSchema.methods.revoke = async function (reason = 'user_request') {
//   try {
//     if (!this.isActive) return this;

//     this.isActive = false;
//     this.revokedAt = new Date();
//     this.revokedReason = reason;
//     await this.save();

//     await redisClient.del(this.constructor.getCacheKey(this.deviceId));

//     await AuditLog.logAction({
//       userId: this.userId,
//       action: 'DEVICE_REVOKED',
//       status: 'SUCCESS',
//       severity: 'MEDIUM',
//       metadata: { deviceId: this.deviceId, reason },
//     });

//     userEmitter.emit('device:revoked', {
//       userId: this.userId,
//       deviceId: this.deviceId,
//       reason,
//       timestamp: new Date(),
//     });

//     return this;
//   } catch (error) {
//     logger.error('Device revocation failed', { error: error.message, deviceId: this.deviceId });
//     throw error;
//   }
// };

// // Record login attempt
// DeviceSchema.methods.recordLoginAttempt = async function (success, ipAddress, attemptType = 'login') {
//   try {
//     this.usageStats.totalSessions += 1;
//     if (success) {
//       this.usageStats.successfulLogins += 1;
//       this.usageStats.lastSuccessfulLogin = new Date();
//       this.trustLevel = this.trustLevel === 'new' ? 'recognized' : this.trustLevel;
//     } else {
//       this.usageStats.failedLogins += 1;
//       this.usageStats.lastFailedLogin = new Date();
//       this.trustLevel = this.usageStats.failedLogins > 5 ? 'suspicious' : this.trustLevel;
//     }

//     this.riskScore = this.calculateRiskScore();
//     this.lastSeenAt = new Date();
//     await this.save();
//     await redisClient.setex(this.constructor.getCacheKey(this.deviceId), 3600, JSON.stringify(this.toObject()));

//     await LoginAttempt.recordAttempt(
//       this.userId,
//       ipAddress,
//       attemptType,
//       success ? 'success' : 'failed',
//       {
//         deviceId: this.deviceId,
//         failureReason: success ? undefined : 'invalid_credentials',
//         metadata: { deviceType: this.deviceType },
//       }
//     );

//     return this;
//   } catch (error) {
//     logger.error('Login attempt recording failed', { error: error.message, deviceId: this.deviceId });
//     throw error;
//   }
// };

// // Calculate risk score
// DeviceSchema.methods.calculateRiskScore = function () {
//   let score = 0;

//   if (this.trustLevel === 'new') score += 20;
//   if (this.trustLevel === 'suspicious') score += 50;

//   const failureRate =
//     this.usageStats.totalSessions > 0
//       ? (this.usageStats.failedLogins / this.usageStats.totalSessions) * 100
//       : 0;
//   if (failureRate > 50) score += 30;
//   else if (failureRate > 25) score += 15;

//   const daysSinceRegistered = Math.floor((Date.now() - this.registeredAt) / (24 * 60 * 60 * 1000));
//   if (daysSinceRegistered < 1) score += 15;
//   else if (daysSinceRegistered < 7) score += 10;

//   if (!this.isVerified) score += 10;

//   this.riskScore = Math.min(score, 100);
//   return this.riskScore;
// };

// // Get user devices
// DeviceSchema.statics.getUserDevices = async function (userId, { limit = 10 } = {}) {
//   try {
//     const devices = await this.find({ userId, isActive: true })
//       .sort({ lastSeenAt: -1 })
//       .limit(limit)
//       .lean();

//     return devices.map((device) => ({
//       deviceId: device.deviceId,
//       deviceType: device.deviceType,
//       deviceName: device.deviceName,
//       os: device.os,
//       browser: device.browser,
//       trustLevel: device.trustLevel,
//       riskScore: device.riskScore,
//       lastSeenAt: device.lastSeenAt,
//       registeredAt: device.registeredAt,
//     }));
//   } catch (error) {
//     logger.error('User devices retrieval failed', { error: error.message, userId });
//     throw error;
//   }
// };

// const Device = mongoose.model('Device', DeviceSchema);

// export default Device;


/**
 * Device.js
 * Professional-level model for tracking user devices in auth-service-phase3-kafka
 * Supports device validation, fingerprinting, and trust scoring (NIST 800-63B, OWASP)
 */

import mongoose from 'mongoose';
import crypto from 'crypto';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import AuditLog from './AuditLog.js';
import LoginAttempt from './LoginAttempt.js';

// Device Schema
const DeviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: [true, 'Device ID is required'],
      unique: true,
      default: () => crypto.randomBytes(16).toString('hex'),
    },
    userId: {
      type: String, // Reference to User.userId (UUID string)
      required: [true, 'User ID is required'],
      index: true,
    },
    fingerprintHash: {
      type: String, // Hashed device fingerprint
      required: [true, 'Fingerprint hash is required'],
      index: true,
      select: false,
    },
    deviceType: {
      type: String,
      enum: ['desktop', 'mobile', 'tablet', 'unknown'],
      required: true,
      default: 'unknown',
    },
    deviceName: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    os: String,
    browser: String,
    trustLevel: {
      type: String,
      enum: ['trusted', 'recognized', 'new', 'suspicious'],
      default: 'new',
      index: true,
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verifiedAt: Date,
    lastSeenAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    revokedAt: Date,
    revokedReason: {
      type: String,
      enum: ['user_request', 'security_breach', 'session_timeout'],
    },
    usageStats: {
      totalSessions: { type: Number, default: 0 },
      successfulLogins: { type: Number, default: 0 },
      failedLogins: { type: Number, default: 0 },
      lastSuccessfulLogin: Date,
      lastFailedLogin: Date,
    },
    metadata: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
    },
  },
  {
    timestamps: true,
    collection: 'devices',
    shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
  }
);

// Optimized indexes
DeviceSchema.index({ userId: 1, isActive: 1 });
DeviceSchema.index({ deviceId: 1, registeredAt: -1 });

// Generate fingerprint hash
DeviceSchema.statics.generateFingerprintHash = function (deviceData) {
  const components = [
    deviceData.userAgent || '',
    deviceData.screenResolution || '',
    deviceData.timezone || '',
    deviceData.language || '',
    deviceData.platform || '',
  ];
  return crypto.createHash('sha256').update(components.join('|')).digest('hex');
};

// Register device
DeviceSchema.statics.registerDevice = async function (userId, deviceData, options = {}) {
  try {
    const { deviceType, deviceName, os, browser, fingerprint, metadata = {} } = deviceData;

    // Limit devices per user (max 10)
    const deviceCount = await this.countDocuments({ userId, isActive: true });
    if (deviceCount >= 10) {
      const oldestDevice = await this.findOne({ userId, isActive: true }).sort({ registeredAt: 1 });
      if (oldestDevice) await oldestDevice.revoke('session_timeout');
    }

    const fingerprintHash = this.generateFingerprintHash(deviceData);
    let device = await this.findOne({ userId, fingerprintHash, isActive: true });

    if (device) {
      device.lastSeenAt = new Date();
      device.deviceType = deviceType || device.deviceType;
      device.deviceName = deviceName || device.deviceName;
      device.os = os || device.os;
      device.browser = browser || device.browser;
      await device.save();
      return device;
    }

    device = new this({
      userId,
      deviceType,
      deviceName,
      os,
      browser,
      fingerprintHash,
      isVerified: options.isVerified || false,
      metadata,
      trustLevel: options.isVerified ? 'trusted' : 'new',
    });

    await device.save();

    await AuditLog.logAction({
      userId,
      action: 'DEVICE_REGISTERED',
      status: 'SUCCESS',
      severity: 'LOW',
      metadata: { deviceId: device.deviceId, deviceType },
    });

    userEmitter.emit('device:registered', {
      userId,
      deviceId: device.deviceId,
      deviceType,
      timestamp: new Date(),
    });

    return device;
  } catch (error) {
    logger.error('Device registration failed', { error: error.message, userId });
    throw error;
  }
};

// Validate device
DeviceSchema.statics.validateDevice = async function (deviceId, fingerprint) {
  try {
    const device = await this.findOne({ deviceId, isActive: true }).select('+fingerprintHash');
    if (!device) throw new Error('Device not found or revoked');

    if (fingerprint) {
      const fingerprintHash = this.generateFingerprintHash({ userAgent: fingerprint });
      if (fingerprintHash !== device.fingerprintHash) throw new Error('Device fingerprint mismatch');
    }

    device.lastSeenAt = new Date();
    await device.save();

    return device;
  } catch (error) {
    logger.error('Device validation failed', { error: error.message, deviceId });
    throw error;
  }
};

// Revoke device
DeviceSchema.methods.revoke = async function (reason = 'user_request') {
  try {
    if (!this.isActive) return this;

    this.isActive = false;
    this.revokedAt = new Date();
    this.revokedReason = reason;
    await this.save();

    await AuditLog.logAction({
      userId: this.userId,
      action: 'DEVICE_REVOKED',
      status: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { deviceId: this.deviceId, reason },
    });

    userEmitter.emit('device:revoked', {
      userId: this.userId,
      deviceId: this.deviceId,
      reason,
      timestamp: new Date(),
    });

    return this;
  } catch (error) {
    logger.error('Device revocation failed', { error: error.message, deviceId: this.deviceId });
    throw error;
  }
};

// Record login attempt
DeviceSchema.methods.recordLoginAttempt = async function (success, ipAddress, attemptType = 'login') {
  try {
    this.usageStats.totalSessions += 1;
    if (success) {
      this.usageStats.successfulLogins += 1;
      this.usageStats.lastSuccessfulLogin = new Date();
      this.trustLevel = this.trustLevel === 'new' ? 'recognized' : this.trustLevel;
    } else {
      this.usageStats.failedLogins += 1;
      this.usageStats.lastFailedLogin = new Date();
      this.trustLevel = this.usageStats.failedLogins > 5 ? 'suspicious' : this.trustLevel;
    }

    this.riskScore = this.calculateRiskScore();
    this.lastSeenAt = new Date();
    await this.save();

    await LoginAttempt.recordAttempt(
      this.userId,
      ipAddress,
      attemptType,
      success ? 'success' : 'failed',
      {
        deviceId: this.deviceId,
        failureReason: success ? undefined : 'invalid_credentials',
        metadata: { deviceType: this.deviceType },
      }
    );

    return this;
  } catch (error) {
    logger.error('Login attempt recording failed', { error: error.message, deviceId: this.deviceId });
    throw error;
  }
};

// Calculate risk score
DeviceSchema.methods.calculateRiskScore = function () {
  let score = 0;

  if (this.trustLevel === 'new') score += 20;
  if (this.trustLevel === 'suspicious') score += 50;

  const failureRate =
    this.usageStats.totalSessions > 0
      ? (this.usageStats.failedLogins / this.usageStats.totalSessions) * 100
      : 0;
  if (failureRate > 50) score += 30;
  else if (failureRate > 25) score += 15;

  const daysSinceRegistered = Math.floor((Date.now() - this.registeredAt) / (24 * 60 * 60 * 1000));
  if (daysSinceRegistered < 1) score += 15;
  else if (daysSinceRegistered < 7) score += 10;

  if (!this.isVerified) score += 10;

  this.riskScore = Math.min(score, 100);
  return this.riskScore;
};

// Get user devices
DeviceSchema.statics.getUserDevices = async function (userId, { limit = 10 } = {}) {
  try {
    const devices = await this.find({ userId, isActive: true })
      .sort({ lastSeenAt: -1 })
      .limit(limit)
      .lean();

    return devices.map((device) => ({
      deviceId: device.deviceId,
      deviceType: device.deviceType,
      deviceName: device.deviceName,
      os: device.os,
      browser: device.browser,
      trustLevel: device.trustLevel,
      riskScore: device.riskScore,
      lastSeenAt: device.lastSeenAt,
      registeredAt: device.registeredAt,
    }));
  } catch (error) {
    logger.error('User devices retrieval failed', { error: error.message, userId });
    throw error;
  }
};

const Device = mongoose.model('Device', DeviceSchema);

export default Device;