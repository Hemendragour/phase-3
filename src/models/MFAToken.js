// // src/models/MFAToken.js
// import mongoose from 'mongoose';
// import crypto from 'crypto';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import Session from './Session.js'; // For session-based risk scoring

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

// // MFA Token Schema
// const MFATokenSchema = new mongoose.Schema(
//   {
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: [true, 'User ID is required'],
//       index: true,
//     },
//     token: {
//       type: String, // Partial token for logging
//       required: true,
//     },
//     hashedToken: {
//       type: String, // SHA256 hash of full token
//       required: true,
//       index: true,
//     },
//     type: {
//       type: String,
//       required: true,
//       enum: ['totp', 'sms', 'email', 'backup', 'push'],
//       default: 'totp',
//     },
//     purpose: {
//       type: String,
//       required: true,
//       enum: ['login', 'password_reset', 'device_verification'],
//       default: 'login',
//     },
//     expiresAt: {
//       type: Date,
//       required: true,
//       index: { expireAfterSeconds: 0 }, // TTL index
//     },
//     attempts: {
//       type: Number,
//       default: 0,
//       max: [5, 'Maximum attempts exceeded'],
//     },
//     isUsed: {
//       type: Boolean,
//       default: false,
//       index: true,
//     },
//     metadata: {
//       ipAddress: String,
//       deviceId: String,
//       sessionId: String,
//     },
//     securityFlags: {
//       highRisk: { type: Boolean, default: false },
//       newDevice: { type: Boolean, default: false },
//     },
//     backupCodes: [
//       {
//         code: String, // Hashed backup code
//         used: { type: Boolean, default: false },
//         usedAt: Date,
//       },
//     ],
//     riskScore: {
//       type: Number,
//       min: 0,
//       max: 100,
//       default: 0,
//     },
//   },
//   {
//     timestamps: true,
//     collection: 'mfa_tokens',
//     shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
//   }
// );

// // Optimized indexes
// MFATokenSchema.index({ userId: 1, type: 1, isUsed: 1 });
// MFATokenSchema.index({ hashedToken: 1, expiresAt: 1 });

// // Cache key generator
// MFATokenSchema.statics.getCacheKey = function (tokenId) {
//   return `mfa:${tokenId}`;
// };

// // Generate secure token
// MFATokenSchema.statics.generateSecureToken = async function (length = 6, type = 'numeric') {
//   const bytes = await crypto.randomBytes(Math.ceil(length * 0.75));
//   switch (type) {
//     case 'numeric':
//       return crypto
//         .randomInt(0, Math.pow(10, length))
//         .toString()
//         .padStart(length, '0');
//     case 'alphanumeric':
//       return bytes
//         .toString('base64')
//         .replace(/[^a-zA-Z0-9]/g, '')
//         .substring(0, length)
//         .toUpperCase();
//     default:
//       return bytes.toString('hex').substring(0, length);
//   }
// };

// // Create MFA token
// MFATokenSchema.statics.createToken = async function (userId, type, purpose, options = {}) {
//   try {
//     const { ttl = 300, metadata = {}, tokenLength = 6, tokenType = 'numeric' } = options;

//     // Rate limiting
//     const recentTokens = await this.countDocuments({
//       userId,
//       type,
//       purpose,
//       createdAt: { $gte: new Date(Date.now() - 60000) }, // 1 minute
//     });
//     if (recentTokens >= 3) throw new Error('Rate limit exceeded');

//     const token = await this.generateSecureToken(tokenLength, tokenType);
//     const hashedToken = crypto
//       .createHash('sha256')
//       .update(token + process.env.MFA_TOKEN_SALT)
//       .digest('hex');

//     const riskScore = await this.calculateRiskScore(userId, metadata);
//     const mfaToken = new this({
//       userId,
//       token: `${token.substring(0, 2)}****`, // Partial for logging
//       hashedToken,
//       type,
//       purpose,
//       expiresAt: new Date(Date.now() + ttl * 1000),
//       metadata,
//       riskScore,
//       securityFlags: {
//         highRisk: riskScore > 70,
//         newDevice: await this.isNewDevice(userId, metadata.deviceId),
//       },
//     });

//     await mfaToken.save();
//     await redisClient.setex(this.getCacheKey(mfaToken._id), ttl, JSON.stringify(mfaToken.toObject()));

//     userEmitter.emit('mfa:created', {
//       tokenId: mfaToken._id,
//       userId,
//       type,
//       purpose,
//       riskScore,
//       timestamp: new Date(),
//     });

//     return { token, tokenId: mfaToken._id, expiresAt: mfaToken.expiresAt };
//   } catch (error) {
//     logger.error('MFA token creation failed', { error: error.message });
//     throw error;
//   }
// };

// // Verify MFA token
// MFATokenSchema.statics.verifyToken = async function (userId, token, type, purpose) {
//   try {
//     const hashedToken = crypto
//       .createHash('sha256')
//       .update(token + process.env.MFA_TOKEN_SALT)
//       .digest('hex');

//     // Check cache
//     const cachedTokens = await redisClient.keys('mfa:*');
//     for (const key of cachedTokens) {
//       const cached = JSON.parse(await redisClient.get(key));
//       if (cached.hashedToken === hashedToken && cached.userId === userId && !cached.isUsed) {
//         const mfaToken = await this.findById(cached._id);
//         if (mfaToken && !mfaToken.isExpired) return await this.processToken(mfaToken, token);
//       }
//     }

//     // Database fallback
//     const mfaToken = await this.findOne({
//       userId,
//       hashedToken,
//       type,
//       purpose,
//       isUsed: false,
//       expiresAt: { $gt: new Date() },
//     });

//     if (!mfaToken) throw new Error('Invalid or expired token');
//     return await this.processToken(mfaToken, token);
//   } catch (error) {
//     logger.error('MFA token verification failed', { error: error.message });
//     userEmitter.emit('mfa:failed', { userId, type, purpose, error: error.message });
//     throw error;
//   }
// };

// // Process token verification
// MFATokenSchema.statics.processToken = async function (mfaToken, token) {
//   if (mfaToken.attempts >= 5) {
//     mfaToken.isUsed = true;
//     await mfaToken.save();
//     throw new Error('Maximum attempts exceeded');
//   }

//   mfaToken.attempts += 1;
//   if (mfaToken.securityFlags.highRisk) {
//     logger.warn('High-risk MFA attempt', { userId: mfaToken.userId, riskScore: mfaToken.riskScore });
//   }

//   mfaToken.isUsed = true;
//   await mfaToken.save();
//   await redisClient.del(this.getCacheKey(mfaToken._id));

//   userEmitter.emit('mfa:verified', {
//     tokenId: mfaToken._id,
//     userId: mfaToken.userId,
//     type: mfaToken.type,
//     purpose: mfaToken.purpose,
//     timestamp: new Date(),
//   });

//   return mfaToken;
// };

// // Calculate risk score
// MFATokenSchema.statics.calculateRiskScore = async function (userId, metadata) {
//   let score = 0;

//   // Check recent sessions
//   const recentSessions = await Session.find({
//     userId,
//     createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
//   }).limit(5);

//   if (recentSessions.length > 3) score += 20;
//   if (metadata.deviceId && !(await this.isNewDevice(userId, metadata.deviceId))) score += 30;

//   // Simple geo check (avoid external dependency)
//   if (recentSessions.length && metadata.ipAddress) {
//     const lastIp = recentSessions[0].ipAddress;
//     if (lastIp && lastIp !== metadata.ipAddress) score += 25;
//   }

//   return Math.min(score, 100);
// };

// // Check new device
// MFATokenSchema.statics.isNewDevice = async function (userId, deviceId) {
//   if (!deviceId) return true;
//   const session = await Session.findOne({ userId, deviceId, isActive: true });
//   return !session;
// };

// // Generate backup codes
// MFATokenSchema.statics.generateBackupCodes = async function (userId, count = 10) {
//   const codes = [];
//   for (let i = 0; i < count; i++) {
//     const code = await this.generateSecureToken(8, 'alphanumeric');
//     codes.push({
//       code: crypto.createHash('sha256').update(code).digest('hex'),
//       used: false,
//     });
//   }

//   await this.updateOne(
//     { userId, type: 'backup', isUsed: false },
//     { $set: { backupCodes: codes, expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) } },
//     { upsert: true }
//   );

//   return codes.map((c) => ({ code: c.code }));
// };

// // Hooks
// MFATokenSchema.pre('save', async function (next) {
//   this.updatedAt = new Date();
//   next();
// });

// const MFAToken = mongoose.model('MFAToken', MFATokenSchema);

// export default MFAToken;



import mongoose from 'mongoose';
import crypto from 'crypto';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import Session from './Session.js'; // For session-based risk scoring

// MFA Token Schema
const MFATokenSchema = new mongoose.Schema(
  {
    userId: {
      type: String, // Reference to User.userId (UUID string)
      required: [true, 'User ID is required'],
      index: true,
    },
    token: {
      type: String, // Partial token for logging
      required: true,
    },
    hashedToken: {
      type: String, // SHA256 hash of full token
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: ['totp', 'sms', 'email', 'backup', 'push'],
      default: 'totp',
    },
    purpose: {
      type: String,
      required: true,
      enum: ['login', 'password_reset', 'device_verification'],
      default: 'login',
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }, // TTL index
    },
    attempts: {
      type: Number,
      default: 0,
      max: [5, 'Maximum attempts exceeded'],
    },
    isUsed: {
      type: Boolean,
      default: false,
      index: true,
    },
    metadata: {
      ipAddress: String,
      deviceId: String,
      sessionId: String,
    },
    securityFlags: {
      highRisk: { type: Boolean, default: false },
      newDevice: { type: Boolean, default: false },
    },
    backupCodes: [
      {
        code: String, // Hashed backup code
        used: { type: Boolean, default: false },
        usedAt: Date,
      },
    ],
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: 'mfa_tokens',
    shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
  }
);

// Optimized indexes
MFATokenSchema.index({ userId: 1, type: 1, isUsed: 1 });
MFATokenSchema.index({ hashedToken: 1, expiresAt: 1 });

// Generate secure token
MFATokenSchema.statics.generateSecureToken = async function (length = 6, type = 'numeric') {
  const bytes = await crypto.randomBytes(Math.ceil(length * 0.75));
  switch (type) {
    case 'numeric':
      return crypto
        .randomInt(0, Math.pow(10, length))
        .toString()
        .padStart(length, '0');
    case 'alphanumeric':
      return bytes
        .toString('base64')
        .replace(/[^a-zA-Z0-9]/g, '')
        .substring(0, length)
        .toUpperCase();
    default:
      return bytes.toString('hex').substring(0, length);
  }
};

// Create MFA token
MFATokenSchema.statics.createToken = async function (userId, type, purpose, options = {}) {
  try {
    const { ttl = 300, metadata = {}, tokenLength = 6, tokenType = 'numeric' } = options;

    // Rate limiting
    const recentTokens = await this.countDocuments({
      userId,
      type,
      purpose,
      createdAt: { $gte: new Date(Date.now() - 60000) }, // 1 minute
    });
    if (recentTokens >= 3) throw new Error('Rate limit exceeded');

    const token = await this.generateSecureToken(tokenLength, tokenType);
    const hashedToken = crypto
      .createHash('sha256')
      .update(token + process.env.MFA_TOKEN_SALT)
      .digest('hex');

    const riskScore = await this.calculateRiskScore(userId, metadata);
    const mfaToken = new this({
      userId,
      token: `${token.substring(0, 2)}****`, // Partial for logging
      hashedToken,
      type,
      purpose,
      expiresAt: new Date(Date.now() + ttl * 1000),
      metadata,
      riskScore,
      securityFlags: {
        highRisk: riskScore > 70,
        newDevice: await this.isNewDevice(userId, metadata.deviceId),
      },
    });

    await mfaToken.save();

    userEmitter.emit('mfa:created', {
      tokenId: mfaToken._id,
      userId,
      type,
      purpose,
      riskScore,
      timestamp: new Date(),
    });

    return { token, tokenId: mfaToken._id, expiresAt: mfaToken.expiresAt };
  } catch (error) {
    logger.error('MFA token creation failed', { error: error.message });
    throw error;
  }
};

// Verify MFA token
MFATokenSchema.statics.verifyToken = async function (userId, token, type, purpose) {
  try {
    const hashedToken = crypto
      .createHash('sha256')
      .update(token + process.env.MFA_TOKEN_SALT)
      .digest('hex');

    // Database query
    const mfaToken = await this.findOne({
      userId,
      hashedToken,
      type,
      purpose,
      isUsed: false,
      expiresAt: { $gt: new Date() },
    });

    if (!mfaToken) throw new Error('Invalid or expired token');
    return await this.processToken(mfaToken, token);
  } catch (error) {
    logger.error('MFA token verification failed', { error: error.message });
    userEmitter.emit('mfa:failed', { userId, type, purpose, error: error.message });
    throw error;
  }
};

// Process token verification
MFATokenSchema.statics.processToken = async function (mfaToken, token) {
  if (mfaToken.attempts >= 5) {
    mfaToken.isUsed = true;
    await mfaToken.save();
    throw new Error('Maximum attempts exceeded');
  }

  mfaToken.attempts += 1;
  if (mfaToken.securityFlags.highRisk) {
    logger.warn('High-risk MFA attempt', { userId: mfaToken.userId, riskScore: mfaToken.riskScore });
  }

  mfaToken.isUsed = true;
  await mfaToken.save();

  userEmitter.emit('mfa:verified', {
    tokenId: mfaToken._id,
    userId: mfaToken.userId,
    type: mfaToken.type,
    purpose: mfaToken.purpose,
    timestamp: new Date(),
  });

  return mfaToken;
};

// Calculate risk score
MFATokenSchema.statics.calculateRiskScore = async function (userId, metadata) {
  let score = 0;

  // Check recent sessions
  const recentSessions = await Session.find({
    userId,
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  }).limit(5);

  if (recentSessions.length > 3) score += 20;
  if (metadata.deviceId && !(await this.isNewDevice(userId, metadata.deviceId))) score += 30;

  // Simple geo check (avoid external dependency)
  if (recentSessions.length && metadata.ipAddress) {
    const lastIp = recentSessions[0].ipAddress;
    if (lastIp && lastIp !== metadata.ipAddress) score += 25;
  }

  return Math.min(score, 100);
};

// Check new device
MFATokenSchema.statics.isNewDevice = async function (userId, deviceId) {
  if (!deviceId) return true;
  const session = await Session.findOne({ userId, deviceId, isActive: true });
  return !session;
};

// Generate backup codes
MFATokenSchema.statics.generateBackupCodes = async function (userId, count = 10) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    const code = await this.generateSecureToken(8, 'alphanumeric');
    codes.push({
      code: crypto.createHash('sha256').update(code).digest('hex'),
      used: false,
    });
  }

  await this.updateOne(
    { userId, type: 'backup', isUsed: false },
    { $set: { backupCodes: codes, expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000) } },
    { upsert: true }
  );

  return codes.map((c) => ({ code: c.code }));
};

// Hooks
MFATokenSchema.pre('save', async function (next) {
  this.updatedAt = new Date();
  next();
});

const MFAToken = mongoose.model('MFAToken', MFATokenSchema);

export default MFAToken;