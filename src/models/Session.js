


// // src/models/Session.js
// import mongoose from 'mongoose';
// import crypto from 'crypto';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import UserEmitter from '../events/emitters/user.emitter.js';

// // Simple logger wrapper to avoid circular dependency
// const logger = {
//   info: (message, meta = {}) => {
//     console.log(`[INFO] ${new Date().toISOString()} - ${message}`, meta);
//   },
//   error: (message, meta = {}) => {
//     console.error(`[ERROR] ${new Date().toISOString()} - ${message}`, meta);
//   },
//   warn: (message, meta = {}) => {
//     console.warn(`[WARN] ${new Date().toISOString()} - ${message}`, meta);
//   },
//   debug: (message, meta = {}) => {
//     console.debug(`[DEBUG] ${new Date().toISOString()} - ${message}`, meta);
//   }
// };

// // Redis client setup with cluster support
// const redisClient = new Redis.Cluster(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     tls: redisConfig.tls,
//   },
//   maxRetriesPerRequest: 10,
//   enableReadyCheck: true,
//   retryDelayOnFailover: 100,
//   retryDelayOnClusterDown: 300,
//   slotsRefreshTimeout: 3000,
//   clusterRetryStrategy: (times) => {
//     const delay = Math.min(times * 100, 3000);
//     logger.warn(`Redis cluster retry attempt ${times}`, {
//       error: 'Connection failed',
//       delay
//     });
//     if (times > 10) {
//       logger.error('Redis cluster retry limit exhausted');
//       return null;
//     }
//     return delay;
//   },
// });

// // Redis connection error handling
// redisClient.on('error', (error) => {
//   logger.error('Redis cluster error', {
//     error: error.message,
//     stack: error.stack
//   });
// });

// redisClient.on('ready', () => {
//   logger.info('Redis cluster connection ready');
// });

// // Session Schema
// const sessionSchema = new mongoose.Schema(
//   {
//     _id: {
//       type: String,
//       default: () => crypto.randomBytes(32).toString('hex'),
//     },
//     userId: {
//       type: String, // Reference to User.userId (string UUID)
//       required: [true, 'User ID is required'],
//       index: true,
//     },
//     deviceId: {
//       type: String,
//       required: true,
//       index: true,
//     },
//     deviceInfo: {
//       userAgent: String,
//       platform: String,
//       browser: String,
//       os: String,
//       deviceType: {
//         type: String,
//         enum: ['mobile', 'tablet', 'desktop', 'other'],
//         default: 'other',
//       },
//     },
//     ipAddress: {
//       type: String,
//       required: true,
//     },
//     refreshToken: {
//       type: String,
//       required: true,
//       unique: true,
//       // REMOVED: index: true - This was causing the duplicate index warning
//     },
//     accessToken: {
//       type: String,
//       sparse: true,
//       index: true,
//     },
//     isActive: {
//       type: Boolean,
//       default: true,
//       index: true,
//     },
//     lastActivity: {
//       type: Date,
//       default: Date.now,
//       index: true,
//     },
//     expiresAt: {
//       type: Date,
//       required: true,
//       index: { expireAfterSeconds: 0 }, // TTL index
//     },
//     sessionType: {
//       type: String,
//       enum: ['web', 'mobile', 'api', 'oauth'],
//       default: 'web',
//     },
//     metadata: {
//       loginMethod: {
//         type: String,
//         enum: ['password', 'otp', 'social', 'sso'],
//         default: 'password',
//       },
//       mfaVerified: { type: Boolean, default: false },
//       riskScore: { type: Number, min: 0, max: 100, default: 0 },
//     },
//   },
//   {
//     timestamps: true,
//     collection: 'sessions',
//     // Note: shardKey is not a Mongoose option, it's configured at MongoDB level
//   }
// );

// // Compound indexes only (removed duplicate single index on refreshToken)
// sessionSchema.index({ userId: 1, isActive: 1, lastActivity: -1 }); // User session queries
// sessionSchema.index({ deviceId: 1, userId: 1 }); // Device tracking
// // Note: refreshToken already has a unique index from the schema definition

// // Cache key generators
// sessionSchema.statics.getCacheKey = function (sessionId) {
//   return `session:${sessionId}`;
// };

// sessionSchema.statics.getUserSessionsKey = function (userId) {
//   return `user:${userId}:sessions`;
// };

// // Session creation with caching and Kafka
// sessionSchema.statics.createSession = async function (data) {
//   try {
//     const ttl = data.sessionType === 'mobile' ? 30 * 24 * 3600 : 24 * 3600; // 30 days for mobile, 1 day for others
//     const expiresAt = new Date(Date.now() + ttl * 1000);
//     const sessionId = crypto.randomBytes(32).toString('hex');
//     const refreshToken = crypto.randomBytes(64).toString('hex');
//     const accessToken = crypto.randomBytes(48).toString('hex');

//     const session = new this({
//       _id: sessionId,
//       ...data,
//       refreshToken,
//       accessToken,
//       expiresAt,
//     });

//     await session.save();

//     // Cache in Redis
//     const cacheData = {
//       _id: session._id,
//       userId: session.userId,
//       deviceId: session.deviceId,
//       accessToken,
//       refreshToken,
//       isActive: session.isActive,
//       expiresAt: session.expiresAt.toISOString(),
//     };
//     await redisClient.setex(this.getCacheKey(sessionId), ttl, JSON.stringify(cacheData));
//     await redisClient.sadd(this.getUserSessionsKey(session.userId), sessionId);

//     // Kafka event
//     UserEmitter.emit('session:created', {
//       sessionId,
//       userId: session.userId,
//       deviceId: session.deviceId,
//       timestamp: new Date(),
//     });

//     return session;
//   } catch (error) {
//     logger.error('Session creation failed', {
//       error: error.message,
//       stack: error.stack
//     });
//     throw error;
//   }
// };

// // Cached session retrieval
// sessionSchema.statics.findByIdCached = async function (sessionId, { skipCache = false, updateActivity = false } = {}) {
//   try {
//     if (!skipCache) {
//       const cached = await redisClient.get(this.getCacheKey(sessionId));
//       if (cached) {
//         const session = JSON.parse(cached);
//         if (updateActivity) await this.updateActivity(sessionId);
//         return session;
//       }
//     }

//     const session = await this.findById(sessionId).lean();
//     if (!session) return null;

//     if (session.isActive) {
//       const ttl = Math.floor((new Date(session.expiresAt) - Date.now()) / 1000);
//       if (ttl > 0) {
//         await redisClient.setex(this.getCacheKey(sessionId), ttl, JSON.stringify(session));
//       }
//     }

//     return session;
//   } catch (error) {
//     logger.error('Session retrieval failed', {
//       error: error.message,
//       stack: error.stack
//     });
//     throw error;
//   }
// };

// // User sessions retrieval
// sessionSchema.statics.findUserSessions = async function (userId, { active = true, limit = 10, skip = 0 } = {}) {
//   try {
//     if (active) {
//       const sessionIds = await redisClient.smembers(this.getUserSessionsKey(userId));
//       if (sessionIds.length) {
//         const sessions = [];
//         for (const id of sessionIds.slice(skip, skip + limit)) {
//           const cached = await redisClient.get(this.getCacheKey(id));
//           if (cached) sessions.push(JSON.parse(cached));
//         }
//         if (sessions.length) return sessions;
//       }
//     }

//     const query = { userId, ...(active && { isActive: true }) };
//     return this.find(query).sort({ lastActivity: -1 }).skip(skip).limit(limit).lean();
//   } catch (error) {
//     logger.error('User sessions fetch failed', {
//       error: error.message,
//       stack: error.stack
//     });
//     throw error;
//   }
// };

// // Session validation with rate limiting
// sessionSchema.statics.validateSession = async function (sessionId, accessToken) {
//   try {
//     const rateLimitKey = `ratelimit:session:${sessionId}`;
//     const attempts = await redisClient.incr(rateLimitKey);
//     if (attempts === 1) await redisClient.expire(rateLimitKey, 60);
//     if (attempts > 100) throw new Error('Rate limit exceeded');

//     const session = await this.findByIdCached(sessionId);
//     if (!session) return { valid: false, reason: 'Session not found' };
//     if (!session.isActive) return { valid: false, reason: 'Session inactive' };
//     if (session.accessToken !== accessToken) return { valid: false, reason: 'Invalid access token' };
//     if (new Date(session.expiresAt) < Date.now()) {
//       await this.invalidateSession(sessionId);
//       return { valid: false, reason: 'Session expired' };
//     }

//     await this.updateActivity(sessionId);
//     return { valid: true, session };
//   } catch (error) {
//     logger.error('Session validation failed', {
//       error: error.message,
//       stack: error.stack
//     });
//     throw error;
//   }
// };

// // Update activity
// sessionSchema.statics.updateActivity = async function (sessionId) {
//   const now = new Date();
//   await this.updateOne({ _id: sessionId }, { $set: { lastActivity: now } });

//   const cached = await redisClient.get(this.getCacheKey(sessionId));
//   if (cached) {
//     const session = JSON.parse(cached);
//     session.lastActivity = now.toISOString();
//     const ttl = await redisClient.ttl(this.getCacheKey(sessionId));
//     if (ttl > 0) await redisClient.setex(this.getCacheKey(sessionId), ttl, JSON.stringify(session));
//   }
// };

// // Invalidate session
// sessionSchema.statics.invalidateSession = async function (sessionId) {
//   try {
//     const session = await this.findById(sessionId);
//     if (!session) return;

//     await this.updateOne({ _id: sessionId }, { $set: { isActive: false } });
//     await redisClient.del(this.getCacheKey(sessionId));
//     await redisClient.srem(this.getUserSessionsKey(session.userId), sessionId);

//     UserEmitter.emit('session:invalidated', {
//       sessionId,
//       userId: session.userId,
//       timestamp: new Date()
//     });
//   } catch (error) {
//     logger.error('Session invalidation failed', {
//       error: error.message,
//       stack: error.stack
//     });
//     throw error;
//   }
// };

// // Invalidate all user sessions
// sessionSchema.statics.invalidateUserSessions = async function (userId) {
//   try {
//     const sessions = await this.find({ userId, isActive: true });

//     // Invalidate all sessions
//     await this.updateMany(
//       { userId, isActive: true },
//       { $set: { isActive: false } }
//     );

//     // Clear from Redis
//     const sessionIds = await redisClient.smembers(this.getUserSessionsKey(userId));
//     if (sessionIds.length > 0) {
//       const pipeline = redisClient.pipeline();
//       sessionIds.forEach(id => pipeline.del(this.getCacheKey(id)));
//       pipeline.del(this.getUserSessionsKey(userId));
//       await pipeline.exec();
//     }

//     UserEmitter.emit('user:all_sessions_invalidated', {
//       userId,
//       sessionCount: sessions.length,
//       timestamp: new Date()
//     });

//     return { invalidatedCount: sessions.length };
//   } catch (error) {
//     logger.error('User sessions invalidation failed', {
//       error: error.message,
//       stack: error.stack,
//       userId
//     });
//     throw error;
//   }
// };

// // Anomaly detection
// sessionSchema.statics.detectAnomalies = async function (userId) {
//   try {
//     const recentSessions = await this.find({
//       userId,
//       createdAt: { $gte: new Date(Date.now() - 3600000) }, // Last hour
//     }).lean();

//     const anomalies = [];
//     const ipAddresses = [...new Set(recentSessions.map((s) => s.ipAddress))];
//     if (ipAddresses.length > 3) {
//       anomalies.push({
//         type: 'multiple_locations',
//         severity: 'high',
//         details: `${ipAddresses.length} different IP addresses detected`
//       });
//     }

//     if (anomalies.length) {
//       UserEmitter.emit('session:anomaly', {
//         userId,
//         anomalies,
//         timestamp: new Date()
//       });
//     }

//     return anomalies;
//   } catch (error) {
//     logger.error('Anomaly detection failed', {
//       error: error.message,
//       stack: error.stack
//     });
//     throw error;
//   }
// };

// // Instance methods
// sessionSchema.methods.extend = async function (additionalTime = 3600) {
//   this.expiresAt = new Date(this.expiresAt.getTime() + additionalTime * 1000);
//   await this.save();

//   const ttl = Math.floor((this.expiresAt - Date.now()) / 1000);
//   await redisClient.expire(Session.getCacheKey(this._id), ttl);

//   return this;
// };

// sessionSchema.methods.refreshTokens = async function () {
//   this.accessToken = crypto.randomBytes(48).toString('hex');
//   this.refreshToken = crypto.randomBytes(64).toString('hex');
//   await this.save();

//   const cached = await redisClient.get(Session.getCacheKey(this._id));
//   if (cached) {
//     const session = JSON.parse(cached);
//     session.accessToken = this.accessToken;
//     session.refreshToken = this.refreshToken;
//     const ttl = await redisClient.ttl(Session.getCacheKey(this._id));
//     if (ttl > 0) await redisClient.setex(Session.getCacheKey(this._id), ttl, JSON.stringify(session));
//   }

//   UserEmitter.emit('session:tokens_refreshed', {
//     sessionId: this._id,
//     userId: this.userId,
//     timestamp: new Date(),
//   });

//   return { accessToken: this.accessToken, refreshToken: this.refreshToken };
// };

// // Middleware to check for expired sessions
// sessionSchema.pre('save', function (next) {
//   if (this.expiresAt && new Date(this.expiresAt) < Date.now()) {
//     this.isActive = false;
//   }
//   next();
// });

// const Session = mongoose.model('Session', sessionSchema);

// // Export the Session model
// export default Session;



import mongoose from 'mongoose';
import crypto from 'crypto';
import UserEmitter from '../events/emitters/user.emitter.js';

const logger = {
  info: (msg, meta = {}) => console.log(`[INFO] ${new Date().toISOString()} - ${msg}`, meta),
  error: (msg, meta = {}) => console.error(`[ERROR] ${new Date().toISOString()} - ${msg}`, meta),
  warn: (msg, meta = {}) => console.warn(`[WARN] ${new Date().toISOString()} - ${msg}`, meta),
  debug: (msg, meta = {}) => console.debug(`[DEBUG] ${new Date().toISOString()} - ${msg}`, meta),
};

// Session Schema
const sessionSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: () => crypto.randomBytes(32).toString('hex'),
    },
    userId: {
      type: String,
      required: true,
      index: true,
    },
    deviceId: {
      type: String,
      required: true,
      index: true,
    },
    deviceInfo: {
      userAgent: String,
      platform: String,
      browser: String,
      os: String,
      deviceType: {
        type: String,
        enum: ['mobile', 'tablet', 'desktop', 'other'],
        default: 'other',
      },
    },
    ipAddress: {
      type: String,
      required: true,
    },
    refreshToken: {
      type: String,
      required: true,
      unique: true,
    },
    accessToken: {
      type: String,
      sparse: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastActivity: {
      type: Date,
      default: Date.now,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
    sessionType: {
      type: String,
      enum: ['web', 'mobile', 'api', 'oauth'],
      default: 'web',
    },
    metadata: {
      loginMethod: {
        type: String,
        enum: ['password', 'otp', 'social', 'sso'],
        default: 'password',
      },
      mfaVerified: { type: Boolean, default: false },
      riskScore: { type: Number, min: 0, max: 100, default: 0 },
    },
  },
  {
    timestamps: true,
    collection: 'sessions',
  }
);

// Indexes
sessionSchema.index({ userId: 1, isActive: 1, lastActivity: -1 });
sessionSchema.index({ deviceId: 1, userId: 1 });

// Create session
sessionSchema.statics.createSession = async function (data) {
  try {
    const ttl = data.sessionType === 'mobile' ? 30 * 24 * 3600 : 24 * 3600;
    const expiresAt = new Date(Date.now() + ttl * 1000);

    const session = new this({
      _id: crypto.randomBytes(32).toString('hex'),
      ...data,
      refreshToken: crypto.randomBytes(64).toString('hex'),
      accessToken: crypto.randomBytes(48).toString('hex'),
      expiresAt,
    });

    await session.save();

    UserEmitter.emit('session:created', {
      sessionId: session._id,
      userId: session.userId,
      deviceId: session.deviceId,
      timestamp: new Date(),
    });

    return session;
  } catch (error) {
    logger.error('Session creation failed', { error: error.message });
    throw error;
  }
};

// Find user sessions
sessionSchema.statics.findUserSessions = async function (userId, { active = true, limit = 10, skip = 0 } = {}) {
  try {
    const query = { userId, ...(active && { isActive: true }) };
    return this.find(query).sort({ lastActivity: -1 }).skip(skip).limit(limit).lean();
  } catch (error) {
    logger.error('User sessions fetch failed', { error: error.message });
    throw error;
  }
};

// Validate session
sessionSchema.statics.validateSession = async function (sessionId, accessToken) {
  try {
    const session = await this.findById(sessionId);
    if (!session) return { valid: false, reason: 'Session not found' };
    if (!session.isActive) return { valid: false, reason: 'Session inactive' };
    if (session.accessToken !== accessToken) return { valid: false, reason: 'Invalid access token' };
    if (new Date(session.expiresAt) < Date.now()) {
      await this.invalidateSession(sessionId);
      return { valid: false, reason: 'Session expired' };
    }

    await this.updateActivity(sessionId);
    return { valid: true, session };
  } catch (error) {
    logger.error('Session validation failed', { error: error.message });
    throw error;
  }
};

// Update activity
sessionSchema.statics.updateActivity = async function (sessionId) {
  await this.updateOne({ _id: sessionId }, { $set: { lastActivity: new Date() } });
};

// Invalidate session
sessionSchema.statics.invalidateSession = async function (sessionId) {
  try {
    const session = await this.findById(sessionId);
    if (!session) return;

    session.isActive = false;
    await session.save();

    UserEmitter.emit('session:invalidated', {
      sessionId,
      userId: session.userId,
      timestamp: new Date(),
    });
  } catch (error) {
    logger.error('Session invalidation failed', { error: error.message });
    throw error;
  }
};

// Invalidate all sessions
sessionSchema.statics.invalidateUserSessions = async function (userId) {
  try {
    const sessions = await this.find({ userId, isActive: true });
    await this.updateMany({ userId, isActive: true }, { $set: { isActive: false } });

    UserEmitter.emit('user:all_sessions_invalidated', {
      userId,
      sessionCount: sessions.length,
      timestamp: new Date(),
    });

    return { invalidatedCount: sessions.length };
  } catch (error) {
    logger.error('User sessions invalidation failed', { error: error.message });
    throw error;
  }
};

// Detect anomalies
sessionSchema.statics.detectAnomalies = async function (userId) {
  try {
    const recentSessions = await this.find({
      userId,
      createdAt: { $gte: new Date(Date.now() - 3600000) },
    }).lean();

    const anomalies = [];
    const ipAddresses = [...new Set(recentSessions.map((s) => s.ipAddress))];
    if (ipAddresses.length > 3) {
      anomalies.push({
        type: 'multiple_locations',
        severity: 'high',
        details: `${ipAddresses.length} different IP addresses detected`,
      });
    }

    if (anomalies.length) {
      UserEmitter.emit('session:anomaly', {
        userId,
        anomalies,
        timestamp: new Date(),
      });
    }

    return anomalies;
  } catch (error) {
    logger.error('Anomaly detection failed', { error: error.message });
    throw error;
  }
};

// Instance methods
sessionSchema.methods.extend = async function (additionalTime = 3600) {
  this.expiresAt = new Date(this.expiresAt.getTime() + additionalTime * 1000);
  await this.save();
  return this;
};

sessionSchema.methods.refreshTokens = async function () {
  this.accessToken = crypto.randomBytes(48).toString('hex');
  this.refreshToken = crypto.randomBytes(64).toString('hex');
  await this.save();

  UserEmitter.emit('session:tokens_refreshed', {
    sessionId: this._id,
    userId: this.userId,
    timestamp: new Date(),
  });

  return { accessToken: this.accessToken, refreshToken: this.refreshToken };
};

sessionSchema.pre('save', function (next) {
  if (this.expiresAt && new Date(this.expiresAt) < Date.now()) {
    this.isActive = false;
  }
  next();
});

const Session = mongoose.model('Session', sessionSchema);
export default Session;
