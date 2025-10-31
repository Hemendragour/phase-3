

// import mongoose from 'mongoose';
// import bcrypt from 'bcrypt';
// import Redis from 'ioredis';
// import validator from 'validator';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import AuditLog from './AuditLog.js';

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

// // Password History Schema
// const PasswordHistorySchema = new mongoose.Schema(
//   {
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: [true, 'User ID is required'],
//       index: true,
//     },
//     passwordHash: {
//       type: String,
//       required: [true, 'Password hash is required'],
//     },
//     algorithm: {
//       type: String,
//       default: 'bcrypt',
//       enum: ['bcrypt'],
//     },
//     createdAt: {
//       type: Date,
//       default: Date.now,
//       required: true,
//       index: true,
//     },
//     expiredAt: {
//       type: Date,
//       index: { sparse: true },
//     },
//     changeReason: {
//       type: String,
//       required: true,
//       enum: ['USER_INITIATED', 'FORGOT_PASSWORD', 'EXPIRED', 'SECURITY_INCIDENT'],
//     },
//     changeLocation: {
//       ipAddress: {
//         type: String,
//         validate: [validator.isIP, 'Invalid IP address'],
//       },
//       userAgent: String,
//     },
//     compromised: {
//       type: Boolean,
//       default: false,
//       index: true,
//     },
//     compromisedDate: Date,
//     compromisedReason: String,
//   },
//   {
//     timestamps: true,
//     collection: 'password_history',
//     shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
//   }
// );

// // Optimized indexes
// PasswordHistorySchema.index({ userId: 1, createdAt: -1 });
// PasswordHistorySchema.index({ userId: 1, compromised: 1 });

// // Cache key generator
// PasswordHistorySchema.statics.getCacheKey = function (userId) {
//   return `pwd_history:${userId}`;
// };

// // Check password
// PasswordHistorySchema.methods.checkPassword = async function (plainPassword) {
//   try {
//     return await bcrypt.compare(plainPassword, this.passwordHash);
//   } catch (error) {
//     logger.error('Password comparison failed', { error: error.message, userId: this.userId });
//     return false;
//   }
// };

// // Add password
// PasswordHistorySchema.statics.addPassword = async function (userId, plainPassword, options = {}) {
//   try {
//     const {
//       changeReason = 'USER_INITIATED',
//       changeLocation = {},
//       expirationDays = 90, // NIST recommends max 90-day validity
//     } = options;

//     // Check for reuse
//     const reuseCheck = await this.checkPasswordReuse(userId, plainPassword);
//     if (reuseCheck.isReused) {
//       logger.warn('Password reuse detected', { userId, lastUsed: reuseCheck.lastUsed });
//       throw new Error('Password reuse detected');
//     }

//     const passwordHash = await bcrypt.hash(plainPassword, 12);
//     const passwordEntry = new this({
//       userId,
//       passwordHash,
//       changeReason,
//       changeLocation,
//       expiredAt: new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000),
//     });

//     await passwordEntry.save();

//     // Clean up old entries (keep last 5)
//     await this.cleanupOldEntries(userId, 5);

//     // Log to AuditLog
//     await AuditLog.logAction({
//       userId,
//       action: 'PASSWORD_CHANGE',
//       ipAddress: changeLocation.ipAddress,
//       userAgent: changeLocation.userAgent,
//       status: 'SUCCESS',
//       severity: 'MEDIUM',
//       metadata: { changeReason },
//     });

//     // Clear cache
//     await redisClient.del(this.getCacheKey(userId));

//     // Emit event
//     userEmitter.emit('password:changed', {
//       userId,
//       entryId: passwordEntry._id,
//       changeReason,
//       timestamp: new Date(),
//     });

//     return passwordEntry;
//   } catch (error) {
//     logger.error('Password history addition failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Check password reuse
// PasswordHistorySchema.statics.checkPasswordReuse = async function (userId, plainPassword, historyLimit = 5) {
//   try {
//     const cacheKey = this.getCacheKey(userId);
//     const cached = await redisClient.get(cacheKey);
//     if (cached) {
//       const entries = JSON.parse(cached);
//       for (const entry of entries) {
//         const matches = await bcrypt.compare(plainPassword, entry.passwordHash);
//         if (matches) {
//           return { isReused: true, lastUsed: new Date(entry.createdAt), entryId: entry._id };
//         }
//       }
//       return { isReused: false };
//     }

//     const recentPasswords = await this.find({ userId })
//       .sort({ createdAt: -1 })
//       .limit(historyLimit)
//       .lean();

//     for (const entry of recentPasswords) {
//       const matches = await bcrypt.compare(plainPassword, entry.passwordHash);
//       if (matches) {
//         await redisClient.setex(cacheKey, 86400, JSON.stringify(recentPasswords));
//         return { isReused: true, lastUsed: new Date(entry.createdAt), entryId: entry._id };
//       }
//     }

//     await redisClient.setex(cacheKey, 86400, JSON.stringify(recentPasswords));
//     return { isReused: false };
//   } catch (error) {
//     logger.error('Password reuse check failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Mark as compromised
// PasswordHistorySchema.methods.markAsCompromised = async function (reason) {
//   try {
//     this.compromised = true;
//     this.compromisedDate = new Date();
//     this.compromisedReason = reason;
//     await this.save();

//     // Log to AuditLog
//     await AuditLog.logAction({
//       userId: this.userId,
//       action: 'SUSPICIOUS_ACTIVITY',
//       status: 'WARNING',
//       severity: 'HIGH',
//       metadata: { compromisedReason: reason },
//     });

//     // Emit event
//     userEmitter.emit('password:compromised', {
//       userId: this.userId,
//       entryId: this._id,
//       reason,
//       timestamp: new Date(),
//     });

//     return this;
//   } catch (error) {
//     logger.error('Mark password as compromised failed', { error: error.message, userId: this.userId });
//     throw error;
//   }
// };

// // Get password history (sanitized)
// PasswordHistorySchema.statics.getPasswordHistory = async function (userId, { limit = 5 } = {}) {
//   try {
//     const entries = await this.find({ userId })
//       .sort({ createdAt: -1 })
//       .limit(limit)
//       .lean();

//     return entries.map((entry) => ({
//       id: entry._id,
//       createdAt: entry.createdAt,
//       changeReason: entry.changeReason,
//       isCompromised: entry.compromised,
//       compromisedDate: entry.compromisedDate,
//       expiredAt: entry.expiredAt,
//     }));
//   } catch (error) {
//     logger.error('Password history retrieval failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Generate compliance report
// PasswordHistorySchema.statics.generateComplianceReport = async function (userId) {
//   try {
//     const history = await this.getPasswordHistory(userId);
//     if (!history.length) {
//       return { status: 'no_history', userId, message: 'No password history found' };
//     }

//     const latest = history[0];
//     const daysSinceLastChange = Math.floor((new Date() - new Date(latest.createdAt)) / (1000 * 60 * 60 * 24));
//     const recommendations = [];

//     if (daysSinceLastChange > 90) {
//       recommendations.push('Change password: Over 90 days old');
//     }
//     if (history.some((entry) => entry.isCompromised)) {
//       recommendations.push('Compromised passwords detected; ensure current password is secure');
//     }
//     if (history.length < 3) {
//       recommendations.push('Increase frequency of password changes for better security');
//     }

//     return {
//       status: 'compliant',
//       userId,
//       totalPasswordChanges: history.length,
//       lastPasswordChange: latest.createdAt,
//       daysSinceLastChange,
//       compromisedCount: history.filter((entry) => entry.isCompromised).length,
//       recommendations,
//     };
//   } catch (error) {
//     logger.error('Compliance report generation failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Cleanup old entries
// PasswordHistorySchema.statics.cleanupOldEntries = async function (userId, keepCount = 5) {
//   try {
//     const entries = await this.find({ userId }).sort({ createdAt: -1 });
//     if (entries.length > keepCount) {
//       const toDelete = entries.slice(keepCount).map((entry) => entry._id);
//       const result = await this.deleteMany({ _id: { $in: toDelete } });
//       await redisClient.del(this.getCacheKey(userId));
//       logger.info(`Cleaned ${result.deletedCount} password entries for user ${userId}`);
//       return result.deletedCount;
//     }
//     return 0;
//   } catch (error) {
//     logger.error('Password history cleanup failed', { error: error.message, userId });
//     throw error;
//   }
// };

// const PasswordHistory = mongoose.model('PasswordHistory', PasswordHistorySchema);

// export default PasswordHistory;



import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import validator from 'validator';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import AuditLog from './AuditLog.js';

// Password History Schema
const PasswordHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: String, // Reference to User.userId (UUID string)
      required: [true, 'User ID is required'],
      index: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
    },
    algorithm: {
      type: String,
      default: 'bcrypt',
      enum: ['bcrypt'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
      index: true,
    },
    expiredAt: {
      type: Date,
      index: { sparse: true },
    },
    changeReason: {
      type: String,
      required: true,
      enum: ['USER_INITIATED', 'FORGOT_PASSWORD', 'EXPIRED', 'SECURITY_INCIDENT'],
    },
    changeLocation: {
      ipAddress: {
        type: String,
        validate: [validator.isIP, 'Invalid IP address'],
      },
      userAgent: String,
    },
    compromised: {
      type: Boolean,
      default: false,
      index: true,
    },
    compromisedDate: Date,
    compromisedReason: String,
  },
  {
    timestamps: true,
    collection: 'password_history',
    shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
  }
);

// Optimized indexes
PasswordHistorySchema.index({ userId: 1, createdAt: -1 });
PasswordHistorySchema.index({ userId: 1, compromised: 1 });

// Check password
PasswordHistorySchema.methods.checkPassword = async function (plainPassword) {
  try {
    return await bcrypt.compare(plainPassword, this.passwordHash);
  } catch (error) {
    logger.error('Password comparison failed', { error: error.message, userId: this.userId });
    return false;
  }
};

// Add password
PasswordHistorySchema.statics.addPassword = async function (userId, plainPassword, options = {}) {
  try {
    const {
      changeReason = 'USER_INITIATED',
      changeLocation = {},
      expirationDays = 90, // NIST recommends max 90-day validity
    } = options;

    // Check for reuse
    const reuseCheck = await this.checkPasswordReuse(userId, plainPassword);
    if (reuseCheck.isReused) {
      logger.warn('Password reuse detected', { userId, lastUsed: reuseCheck.lastUsed });
      throw new Error('Password reuse detected');
    }

    const passwordHash = await bcrypt.hash(plainPassword, 12);
    const passwordEntry = new this({
      userId,
      passwordHash,
      changeReason,
      changeLocation,
      expiredAt: new Date(Date.now() + expirationDays * 24 * 60 * 60 * 1000),
    });

    await passwordEntry.save();

    // Clean up old entries (keep last 5)
    await this.cleanupOldEntries(userId, 5);

    // Log to AuditLog
    await AuditLog.logAction({
      userId,
      action: 'PASSWORD_CHANGE',
      ipAddress: changeLocation.ipAddress,
      userAgent: changeLocation.userAgent,
      status: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { changeReason },
    });

    // Emit event
    userEmitter.emit('password:changed', {
      userId,
      entryId: passwordEntry._id,
      changeReason,
      timestamp: new Date(),
    });

    return passwordEntry;
  } catch (error) {
    logger.error('Password history addition failed', { error: error.message, userId });
    throw error;
  }
};

// Check password reuse
PasswordHistorySchema.statics.checkPasswordReuse = async function (userId, plainPassword, historyLimit = 5) {
  try {
    const recentPasswords = await this.find({ userId })
      .sort({ createdAt: -1 })
      .limit(historyLimit)
      .lean();

    for (const entry of recentPasswords) {
      const matches = await bcrypt.compare(plainPassword, entry.passwordHash);
      if (matches) {
        return { isReused: true, lastUsed: new Date(entry.createdAt), entryId: entry._id };
      }
    }

    return { isReused: false };
  } catch (error) {
    logger.error('Password reuse check failed', { error: error.message, userId });
    throw error;
  }
};

// Mark as compromised
PasswordHistorySchema.methods.markAsCompromised = async function (reason) {
  try {
    this.compromised = true;
    this.compromisedDate = new Date();
    this.compromisedReason = reason;
    await this.save();

    // Log to AuditLog
    await AuditLog.logAction({
      userId: this.userId,
      action: 'SUSPICIOUS_ACTIVITY',
      status: 'WARNING',
      severity: 'HIGH',
      metadata: { compromisedReason: reason },
    });

    // Emit event
    userEmitter.emit('password:compromised', {
      userId: this.userId,
      entryId: this._id,
      reason,
      timestamp: new Date(),
    });

    return this;
  } catch (error) {
    logger.error('Mark password as compromised failed', { error: error.message, userId: this.userId });
    throw error;
  }
};

// Get password history (sanitized)
PasswordHistorySchema.statics.getPasswordHistory = async function (userId, { limit = 5 } = {}) {
  try {
    const entries = await this.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return entries.map((entry) => ({
      id: entry._id,
      createdAt: entry.createdAt,
      changeReason: entry.changeReason,
      isCompromised: entry.compromised,
      compromisedDate: entry.compromisedDate,
      expiredAt: entry.expiredAt,
    }));
  } catch (error) {
    logger.error('Password history retrieval failed', { error: error.message, userId });
    throw error;
  }
};

// Generate compliance report
PasswordHistorySchema.statics.generateComplianceReport = async function (userId) {
  try {
    const history = await this.getPasswordHistory(userId);
    if (!history.length) {
      return { status: 'no_history', userId, message: 'No password history found' };
    }

    const latest = history[0];
    const daysSinceLastChange = Math.floor((new Date() - new Date(latest.createdAt)) / (1000 * 60 * 60 * 24));
    const recommendations = [];

    if (daysSinceLastChange > 90) {
      recommendations.push('Change password: Over 90 days old');
    }
    if (history.some((entry) => entry.isCompromised)) {
      recommendations.push('Compromised passwords detected; ensure current password is secure');
    }
    if (history.length < 3) {
      recommendations.push('Increase frequency of password changes for better security');
    }

    return {
      status: 'compliant',
      userId,
      totalPasswordChanges: history.length,
      lastPasswordChange: latest.createdAt,
      daysSinceLastChange,
      compromisedCount: history.filter((entry) => entry.isCompromised).length,
      recommendations,
    };
  } catch (error) {
    logger.error('Compliance report generation failed', { error: error.message, userId });
    throw error;
  }
};

// Cleanup old entries
PasswordHistorySchema.statics.cleanupOldEntries = async function (userId, keepCount = 5) {
  try {
    const entries = await this.find({ userId }).sort({ createdAt: -1 });
    if (entries.length > keepCount) {
      const toDelete = entries.slice(keepCount).map((entry) => entry._id);
      const result = await this.deleteMany({ _id: { $in: toDelete } });
      logger.info(`Cleaned ${result.deletedCount} password entries for user ${userId}`);
      return result.deletedCount;
    }
    return 0;
  } catch (error) {
    logger.error('Password history cleanup failed', { error: error.message, userId });
    throw error;
  }
};

const PasswordHistory = mongoose.model('PasswordHistory', PasswordHistorySchema);

export default PasswordHistory;