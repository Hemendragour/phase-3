


// // src/models/RefreshToken.js
// import mongoose from 'mongoose';
// import crypto from 'crypto';
// import jwt from 'jsonwebtoken';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import Session from './Session.js';
// import MFAToken from './MFAToken.js';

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

// // Refresh Token Schema
// const RefreshTokenSchema = new mongoose.Schema(
//   {
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: [true, 'User ID is required'],
//       // Removed index: true - handled by compound index below
//     },
//     token: {
//       type: String, // Partial token for logging
//       required: true,
//     },
//     hashedToken: {
//       type: String, // SHA256 hash of full token
//       required: true,
//       select: false,
//       // Removed index: true - handled by compound index below
//     },
//     jti: {
//       type: String, // JWT ID
//       required: true,
//       unique: true,
//       // Note: unique: true automatically creates an index
//     },
//     family: {
//       type: String, // Token family for rotation
//       required: true,
//       // Removed index: true - handled by compound index below
//     },
//     generation: {
//       type: Number,
//       default: 0,
//     },
//     scope: [
//       {
//         type: String,
//         enum: ['read:profile', 'write:profile', 'read:data', 'write:data', 'api:limited'],
//       },
//     ],
//     expiresAt: {
//       type: Date,
//       required: true,
//       index: { expireAfterSeconds: 0 }, // TTL index - keep this as it's special
//     },
//     isRevoked: {
//       type: Boolean,
//       default: false,
//       // Removed index: true - handled by compound index below
//     },
//     revokedAt: Date,
//     revokedReason: {
//       type: String,
//       enum: ['user_logout', 'security_breach', 'token_rotation', 'password_change'],
//     },
//     deviceInfo: {
//       deviceId: { type: String, required: true },
//       deviceType: {
//         type: String,
//         enum: ['web', 'mobile', 'desktop'],
//         required: true,
//       },
//       os: String,
//       browser: String,
//     },
//     sessionInfo: {
//       sessionId: { type: String, required: true },
//       ipAddress: String,
//       lastActivity: { type: Date, default: Date.now },
//     },
//     securityMetrics: {
//       riskScore: { type: Number, min: 0, max: 100, default: 0 },
//       mfaVerified: { type: Boolean, default: false },
//       lastMfaVerification: Date,
//     },
//   },
//   {
//     timestamps: true,
//     collection: 'refresh_tokens',
//     shardKey: { userId: 'hashed' }, // Hashed sharding for scalability
//   }
// );

// // Optimized indexes - No duplicates!
// // Note: jti already has unique index from field definition
// RefreshTokenSchema.index({ userId: 1, 'deviceInfo.deviceId': 1, isRevoked: 1 });
// RefreshTokenSchema.index({ family: 1, generation: -1 });
// RefreshTokenSchema.index({ hashedToken: 1 }); // Separate index for hashedToken queries
// // Removed { jti: 1, expiresAt: 1 } because jti already has unique index

// // Cache key generator
// RefreshTokenSchema.statics.getCacheKey = function (tokenId) {
//   return `refresh:${tokenId}`;
// };

// // Generate secure token
// RefreshTokenSchema.statics.generateToken = async function (payload, { ttl = 30 * 24 * 60 * 60 } = {}) {
//   const jti = (await crypto.randomBytes(32)).toString('hex');
//   const token = jwt.sign(
//     {
//       ...payload,
//       jti,
//       type: 'refresh',
//       iat: Math.floor(Date.now() / 1000),
//       iss: process.env.JWT_ISSUER || 'auth-service',
//       aud: payload.audience || 'web',
//     },
//     process.env.JWT_PRIVATE_KEY,
//     {
//       expiresIn: ttl,
//       algorithm: 'RS256',
//       keyid: process.env.JWT_KEY_ID,
//     }
//   );
//   return { token, jti };
// };

// // Create refresh token
// RefreshTokenSchema.statics.createToken = async function (userId, deviceInfo, options = {}) {
//   try {
//     const { scope = ['read:profile'], sessionInfo = {}, ttl = 30 * 24 * 60 * 60, family } = options;

//     // Limit active tokens (max 5 per user)
//     const activeTokens = await this.countDocuments({ userId, isRevoked: false, expiresAt: { $gt: new Date() } });
//     if (activeTokens >= 5) {
//       const oldestToken = await this.findOne({ userId, isRevoked: false }).sort('createdAt');
//       if (oldestToken) await oldestToken.revoke('token_rotation');
//     }

//     const { token, jti } = await this.generateToken({ sub: userId });
//     const hashedToken = crypto
//       .createHash('sha256')
//       .update(token + process.env.REFRESH_TOKEN_SALT)
//       .digest('hex');

//     const securityMetrics = await this.calculateSecurityMetrics(userId, deviceInfo, sessionInfo);
//     const tokenFamily = family || (await crypto.randomBytes(16)).toString('hex');

//     const refreshToken = new this({
//       userId,
//       token: `${token.substring(0, 10)}...`,
//       hashedToken,
//       jti,
//       family: tokenFamily,
//       scope,
//       expiresAt: new Date(Date.now() + ttl * 1000),
//       deviceInfo,
//       sessionInfo: {
//         ...sessionInfo,
//         sessionId: sessionInfo.sessionId || (await crypto.randomBytes(16)).toString('hex'),
//       },
//       securityMetrics,
//     });

//     await refreshToken.save();
//     await redisClient.setex(this.getCacheKey(refreshToken._id), ttl, JSON.stringify(refreshToken.toObject()));

//     userEmitter.emit('refresh:created', {
//       tokenId: refreshToken._id,
//       userId,
//       deviceId: deviceInfo.deviceId,
//       timestamp: new Date(),
//     });

//     return { token, tokenId: refreshToken._id, jti, family: tokenFamily, expiresAt: refreshToken.expiresAt };
//   } catch (error) {
//     logger.error('Refresh token creation failed', { error: error.message });
//     throw error;
//   }
// };

// // Verify and use token
// RefreshTokenSchema.statics.useToken = async function (token, { deviceId, sessionId } = {}) {
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_PUBLIC_KEY, {
//       algorithms: ['RS256'],
//       issuer: process.env.JWT_ISSUER || 'auth-service',
//     });

//     const hashedToken = crypto
//       .createHash('sha256')
//       .update(token + process.env.REFRESH_TOKEN_SALT)
//       .digest('hex');

//     // Check cache
//     const cachedTokens = await redisClient.keys('refresh:*');
//     for (const key of cachedTokens) {
//       const cached = JSON.parse(await redisClient.get(key));
//       if (cached.hashedToken === hashedToken && cached.jti === decoded.jti && !cached.isRevoked) {
//         const refreshToken = await this.findById(cached._id).select('+hashedToken');
//         if (refreshToken) return await this.processToken(refreshToken, deviceId, sessionId);
//       }
//     }

//     // Database fallback
//     const refreshToken = await this.findOne({
//       hashedToken,
//       jti: decoded.jti,
//       isRevoked: false,
//       expiresAt: { $gt: new Date() },
//     }).select('+hashedToken');

//     if (!refreshToken) {
//       const revokedToken = await this.findOne({ jti: decoded.jti, isRevoked: true });
//       if (revokedToken) {
//         await this.revokeTokenFamily(revokedToken.family, 'security_breach');
//         throw new Error('Token reuse detected');
//       }
//       throw new Error('Invalid or expired token');
//     }

//     return await this.processToken(refreshToken, deviceId, sessionId);
//   } catch (error) {
//     logger.error('Refresh token verification failed', { error: error.message });
//     throw error;
//   }
// };

// // Process token
// RefreshTokenSchema.statics.processToken = async function (refreshToken, deviceId, sessionId) {
//   if (deviceId && refreshToken.deviceInfo.deviceId !== deviceId) throw new Error('Device mismatch');
//   if (sessionId && refreshToken.sessionInfo.sessionId !== sessionId) throw new Error('Session mismatch');

//   if (refreshToken.securityMetrics.riskScore > 70 && !refreshToken.securityMetrics.mfaVerified) {
//     throw new Error('MFA verification required');
//   }

//   refreshToken.sessionInfo.lastActivity = new Date();
//   await refreshToken.save();
//   await redisClient.setex(
//     this.getCacheKey(refreshToken._id),
//     Math.floor((refreshToken.expiresAt - Date.now()) / 1000),
//     JSON.stringify(refreshToken.toObject())
//   );

//   return refreshToken;
// };

// // Rotate token
// RefreshTokenSchema.statics.rotateToken = async function (currentToken, options = {}) {
//   try {
//     const { scope, ttl = 30 * 24 * 60 * 60 } = options;
//     const oldToken = await this.useToken(currentToken);

//     const newTokenData = await this.createToken(oldToken.userId, oldToken.deviceInfo, {
//       scope: scope || oldToken.scope,
//       sessionInfo: oldToken.sessionInfo,
//       ttl,
//       family: oldToken.family,
//     });

//     const newToken = await this.findById(newTokenData.tokenId);
//     newToken.generation = oldToken.generation + 1;
//     await newToken.save();

//     await oldToken.revoke('token_rotation');

//     userEmitter.emit('refresh:rotated', {
//       oldTokenId: oldToken._id,
//       newTokenId: newToken._id,
//       userId: oldToken.userId,
//       timestamp: new Date(),
//     });

//     return newTokenData;
//   } catch (error) {
//     logger.error('Token rotation failed', { error: error.message });
//     throw error;
//   }
// };

// // Calculate security metrics
// RefreshTokenSchema.statics.calculateSecurityMetrics = async function (userId, deviceInfo, sessionInfo) {
//   let riskScore = 0;

//   // Check device
//   const existingSession = await Session.findOne({ userId, deviceId: deviceInfo.deviceId, isActive: true });
//   if (!existingSession) riskScore += 25;

//   // Check IP
//   const recentSessions = await Session.find({
//     userId,
//     createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
//   }).limit(5);
//   if (recentSessions.length && sessionInfo.ipAddress) {
//     const lastIp = recentSessions[0].ipAddress;
//     if (lastIp && lastIp !== sessionInfo.ipAddress) riskScore += 20;
//   }

//   // Check MFA
//   const recentMfa = await MFAToken.findOne({
//     userId,
//     isUsed: true,
//     purpose: 'login',
//     createdAt: { $gte: new Date(Date.now() - 3600000) },
//   });
//   const mfaVerified = !!recentMfa;
//   if (mfaVerified) riskScore = Math.max(0, riskScore - 30);

//   return {
//     riskScore: Math.min(riskScore, 100),
//     mfaVerified,
//     lastMfaVerification: recentMfa?.createdAt,
//   };
// };

// // Revoke token
// RefreshTokenSchema.methods.revoke = async function (reason = 'user_request') {
//   if (this.isRevoked) return this;

//   this.isRevoked = true;
//   this.revokedAt = new Date();
//   this.revokedReason = reason;
//   await this.save();
//   await redisClient.del(this.constructor.getCacheKey(this._id));

//   userEmitter.emit('refresh:revoked', {
//     tokenId: this._id,
//     userId: this.userId,
//     reason,
//     timestamp: new Date(),
//   });

//   return this;
// };

// // Revoke token family
// RefreshTokenSchema.statics.revokeTokenFamily = async function (family, reason = 'security_breach') {
//   const tokens = await this.find({ family, isRevoked: false });
//   await Promise.all(tokens.map((token) => token.revoke(reason)));
//   return tokens.length;
// };

// // Revoke user tokens
// RefreshTokenSchema.statics.revokeUserTokens = async function (userId, reason = 'user_request', { excludeTokenId } = {}) {
//   const query = { userId, isRevoked: false };
//   if (excludeTokenId) query._id = { $ne: excludeTokenId };

//   const tokens = await this.find(query);
//   await Promise.all(tokens.map((token) => token.revoke(reason)));
//   return tokens.length;
// };

// // Get active sessions
// RefreshTokenSchema.statics.getActiveSessions = async function (userId, { limit = 20 } = {}) {
//   const tokens = await this.find({
//     userId,
//     isRevoked: false,
//     expiresAt: { $gt: new Date() },
//   })
//     .sort('-sessionInfo.lastActivity')
//     .limit(limit)
//     .lean();

//   return tokens.map((token) => ({
//     tokenId: token._id,
//     device: token.deviceInfo,
//     sessionId: token.sessionInfo.sessionId,
//     lastActivity: token.sessionInfo.lastActivity,
//     expiresAt: token.expiresAt,
//   }));
// };

// const RefreshToken = mongoose.model('RefreshToken', RefreshTokenSchema);

// export default RefreshToken;


import mongoose from 'mongoose';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import Session from './Session.js';
import MFAToken from './MFAToken.js';

// Refresh Token Schema
const RefreshTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'User ID is required'],
    },
    token: {
      type: String,
      required: true,
    },
    hashedToken: {
      type: String,
      required: true,
      select: false,
    },
    jti: {
      type: String,
      required: true,
      unique: true,
    },
    family: {
      type: String,
      required: true,
    },
    generation: {
      type: Number,
      default: 0,
    },
    scope: [
      {
        type: String,
        enum: ['read:profile', 'write:profile', 'read:data', 'write:data', 'api:limited'],
      },
    ],
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
    isRevoked: {
      type: Boolean,
      default: false,
    },
    revokedAt: Date,
    revokedReason: {
      type: String,
      enum: ['user_logout', 'security_breach', 'token_rotation', 'password_change'],
    },
    deviceInfo: {
      deviceId: { type: String, required: true },
      deviceType: {
        type: String,
        enum: ['web', 'mobile', 'desktop'],
        required: true,
      },
      os: String,
      browser: String,
    },
    sessionInfo: {
      sessionId: { type: String, required: true },
      ipAddress: String,
      lastActivity: { type: Date, default: Date.now },
    },
    securityMetrics: {
      riskScore: { type: Number, min: 0, max: 100, default: 0 },
      mfaVerified: { type: Boolean, default: false },
      lastMfaVerification: Date,
    },
  },
  {
    timestamps: true,
    collection: 'refresh_tokens',
    shardKey: { userId: 'hashed' },
  }
);

// Indexes
RefreshTokenSchema.index({ userId: 1, 'deviceInfo.deviceId': 1, isRevoked: 1 });
RefreshTokenSchema.index({ family: 1, generation: -1 });
RefreshTokenSchema.index({ hashedToken: 1 });

// Generate JWT
RefreshTokenSchema.statics.generateToken = async function (payload, { ttl = 30 * 24 * 60 * 60 } = {}) {
  const jti = (await crypto.randomBytes(32)).toString('hex');
  const token = jwt.sign(
    {
      ...payload,
      jti,
      type: 'refresh',
      iat: Math.floor(Date.now() / 1000),
      iss: process.env.JWT_ISSUER || 'auth-service',
      aud: payload.audience || 'web',
    },
    process.env.JWT_PRIVATE_KEY,
    {
      expiresIn: ttl,
      algorithm: 'RS256',
      keyid: process.env.JWT_KEY_ID,
    }
  );
  return { token, jti };
};

// Create refresh token
RefreshTokenSchema.statics.createToken = async function (userId, deviceInfo, options = {}) {
  try {
    const { scope = ['read:profile'], sessionInfo = {}, ttl = 30 * 24 * 60 * 60, family } = options;

    const activeTokens = await this.countDocuments({ userId, isRevoked: false, expiresAt: { $gt: new Date() } });
    if (activeTokens >= 5) {
      const oldestToken = await this.findOne({ userId, isRevoked: false }).sort('createdAt');
      if (oldestToken) await oldestToken.revoke('token_rotation');
    }

    const { token, jti } = await this.generateToken({ sub: userId });
    const hashedToken = crypto
      .createHash('sha256')
      .update(token + process.env.REFRESH_TOKEN_SALT)
      .digest('hex');

    const securityMetrics = await this.calculateSecurityMetrics(userId, deviceInfo, sessionInfo);
    const tokenFamily = family || (await crypto.randomBytes(16)).toString('hex');

    const refreshToken = new this({
      userId,
      token: `${token.substring(0, 10)}...`,
      hashedToken,
      jti,
      family: tokenFamily,
      scope,
      expiresAt: new Date(Date.now() + ttl * 1000),
      deviceInfo,
      sessionInfo: {
        ...sessionInfo,
        sessionId: sessionInfo.sessionId || (await crypto.randomBytes(16)).toString('hex'),
      },
      securityMetrics,
    });

    await refreshToken.save();

    userEmitter.emit('refresh:created', {
      tokenId: refreshToken._id,
      userId,
      deviceId: deviceInfo.deviceId,
      timestamp: new Date(),
    });

    return { token, tokenId: refreshToken._id, jti, family: tokenFamily, expiresAt: refreshToken.expiresAt };
  } catch (error) {
    logger.error('Refresh token creation failed', { error: error.message });
    throw error;
  }
};

// Use token
RefreshTokenSchema.statics.useToken = async function (token, { deviceId, sessionId } = {}) {
  try {
    const decoded = jwt.verify(token, process.env.JWT_PUBLIC_KEY, {
      algorithms: ['RS256'],
      issuer: process.env.JWT_ISSUER || 'auth-service',
    });

    const hashedToken = crypto
      .createHash('sha256')
      .update(token + process.env.REFRESH_TOKEN_SALT)
      .digest('hex');

    const refreshToken = await this.findOne({
      hashedToken,
      jti: decoded.jti,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    }).select('+hashedToken');

    if (!refreshToken) {
      const revokedToken = await this.findOne({ jti: decoded.jti, isRevoked: true });
      if (revokedToken) {
        await this.revokeTokenFamily(revokedToken.family, 'security_breach');
        throw new Error('Token reuse detected');
      }
      throw new Error('Invalid or expired token');
    }

    return await this.processToken(refreshToken, deviceId, sessionId);
  } catch (error) {
    logger.error('Refresh token verification failed', { error: error.message });
    throw error;
  }
};

// Process token
RefreshTokenSchema.statics.processToken = async function (refreshToken, deviceId, sessionId) {
  if (deviceId && refreshToken.deviceInfo.deviceId !== deviceId) throw new Error('Device mismatch');
  if (sessionId && refreshToken.sessionInfo.sessionId !== sessionId) throw new Error('Session mismatch');

  if (refreshToken.securityMetrics.riskScore > 70 && !refreshToken.securityMetrics.mfaVerified) {
    throw new Error('MFA verification required');
  }

  refreshToken.sessionInfo.lastActivity = new Date();
  await refreshToken.save();

  return refreshToken;
};

// Rotate token
RefreshTokenSchema.statics.rotateToken = async function (currentToken, options = {}) {
  try {
    const { scope, ttl = 30 * 24 * 60 * 60 } = options;
    const oldToken = await this.useToken(currentToken);

    const newTokenData = await this.createToken(oldToken.userId, oldToken.deviceInfo, {
      scope: scope || oldToken.scope,
      sessionInfo: oldToken.sessionInfo,
      ttl,
      family: oldToken.family,
    });

    const newToken = await this.findById(newTokenData.tokenId);
    newToken.generation = oldToken.generation + 1;
    await newToken.save();

    await oldToken.revoke('token_rotation');

    userEmitter.emit('refresh:rotated', {
      oldTokenId: oldToken._id,
      newTokenId: newToken._id,
      userId: oldToken.userId,
      timestamp: new Date(),
    });

    return newTokenData;
  } catch (error) {
    logger.error('Token rotation failed', { error: error.message });
    throw error;
  }
};

// Calculate security metrics
RefreshTokenSchema.statics.calculateSecurityMetrics = async function (userId, deviceInfo, sessionInfo) {
  let riskScore = 0;

  const existingSession = await Session.findOne({ userId, deviceId: deviceInfo.deviceId, isActive: true });
  if (!existingSession) riskScore += 25;

  const recentSessions = await Session.find({
    userId,
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  }).limit(5);
  if (recentSessions.length && sessionInfo.ipAddress) {
    const lastIp = recentSessions[0].ipAddress;
    if (lastIp && lastIp !== sessionInfo.ipAddress) riskScore += 20;
  }

  const recentMfa = await MFAToken.findOne({
    userId,
    isUsed: true,
    purpose: 'login',
    createdAt: { $gte: new Date(Date.now() - 3600000) },
  });
  const mfaVerified = !!recentMfa;
  if (mfaVerified) riskScore = Math.max(0, riskScore - 30);

  return {
    riskScore: Math.min(riskScore, 100),
    mfaVerified,
    lastMfaVerification: recentMfa?.createdAt,
  };
};

// Revoke token
RefreshTokenSchema.methods.revoke = async function (reason = 'user_request') {
  if (this.isRevoked) return this;

  this.isRevoked = true;
  this.revokedAt = new Date();
  this.revokedReason = reason;
  await this.save();

  userEmitter.emit('refresh:revoked', {
    tokenId: this._id,
    userId: this.userId,
    reason,
    timestamp: new Date(),
  });

  return this;
};

// Revoke family
RefreshTokenSchema.statics.revokeTokenFamily = async function (family, reason = 'security_breach') {
  const tokens = await this.find({ family, isRevoked: false });
  await Promise.all(tokens.map((token) => token.revoke(reason)));
  return tokens.length;
};

// Revoke user tokens
RefreshTokenSchema.statics.revokeUserTokens = async function (userId, reason = 'user_request', { excludeTokenId } = {}) {
  const query = { userId, isRevoked: false };
  if (excludeTokenId) query._id = { $ne: excludeTokenId };

  const tokens = await this.find(query);
  await Promise.all(tokens.map((token) => token.revoke(reason)));
  return tokens.length;
};

// Get active sessions
RefreshTokenSchema.statics.getActiveSessions = async function (userId, { limit = 20 } = {}) {
  const tokens = await this.find({
    userId,
    isRevoked: false,
    expiresAt: { $gt: new Date() },
  })
    .sort('-sessionInfo.lastActivity')
    .limit(limit)
    .lean();

  return tokens.map((token) => ({
    tokenId: token._id,
    device: token.deviceInfo,
    sessionId: token.sessionInfo.sessionId,
    lastActivity: token.sessionInfo.lastActivity,
    expiresAt: token.expiresAt,
  }));
};

const RefreshToken = mongoose.model('RefreshToken', RefreshTokenSchema);

export default RefreshToken;
