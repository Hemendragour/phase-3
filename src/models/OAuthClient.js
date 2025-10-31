
// /**
//  * OAuthClient.js
//  * Professional-level OAuth 2.0 client configuration model for auth-service-phase3-kafka
//  * Manages OAuth client credentials and settings for secure API access
//  * Compliant with RFC 6749, 6750, 6819
//  */

// import mongoose from 'mongoose';
// import crypto from 'crypto';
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

// // OAuth Client Schema
// const OAuthClientSchema = new mongoose.Schema(
//   {
//     clientId: {
//       type: String,
//       required: [true, 'Client ID is required'],
//       unique: true,
//       index: true,
//       default: () => crypto.randomBytes(16).toString('hex'),
//     },
//     clientSecret: {
//       type: String, // Hashed secret
//       required: [true, 'Client secret is required'],
//       select: false,
//     },
//     userId: {
//       type: String, // Reference to User.userId (UUID string)
//       required: [true, 'User ID is required'],
//       index: true,
//     },
//     name: {
//       type: String,
//       required: [true, 'Client name is required'],
//       trim: true,
//       maxlength: 100,
//     },
//     redirectUris: [
//       {
//         type: String,
//         required: true,
//         validate: [validator.isURL, 'Invalid redirect URI'],
//       },
//     ],
//     grantTypes: [
//       {
//         type: String,
//         enum: ['authorization_code', 'client_credentials', 'refresh_token'],
//         default: ['authorization_code'],
//       },
//     ],
//     scopes: [
//       {
//         type: String,
//         enum: ['read:profile', 'write:profile', 'read:data', 'write:data', 'api:limited'],
//         default: ['read:profile'],
//       },
//     ],
//     isActive: {
//       type: Boolean,
//       default: true,
//       index: true,
//     },
//     revokedAt: Date,
//     revokedReason: {
//       type: String,
//       enum: ['user_request', 'security_breach', 'admin_action'],
//     },
//     rateLimit: {
//       requestsPerMinute: { type: Number, default: 100 },
//       lastRequest: Date,
//       requestCount: { type: Number, default: 0 },
//     },
//     metadata: {
//       type: Map,
//       of: mongoose.Schema.Types.Mixed,
//     },
//     expiresAt: {
//       type: Date,
//       index: { expireAfterSeconds: 0 },
//       default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year default
//     },
//   },
//   {
//     timestamps: true,
//     collection: 'oauth_clients',
//     shardKey: { clientId: 'hashed' }, // Hashed sharding for scalability
//   }
// );

// // Optimized indexes
// OAuthClientSchema.index({ userId: 1, isActive: 1 });
// OAuthClientSchema.index({ clientId: 1, createdAt: -1 });

// // Cache key generator
// OAuthClientSchema.statics.getCacheKey = function (clientId) {
//   return `oauth:${clientId}`;
// };

// // Generate client secret
// OAuthClientSchema.statics.generateClientSecret = async function () {
//   const secret = (await crypto.randomBytes(32)).toString('hex');
//   const hashedSecret = crypto
//     .createHash('sha256')
//     .update(secret + process.env.OAUTH_CLIENT_SALT)
//     .digest('hex');
//   return { secret, hashedSecret };
// };

// // Create OAuth client
// OAuthClientSchema.statics.createClient = async function (userId, name, redirectUris, options = {}) {
//   try {
//     const { grantTypes = ['authorization_code'], scopes = ['read:profile'], metadata = {} } = options;

//     // Rate limiting: max 10 clients per user
//     const clientCount = await this.countDocuments({ userId, isActive: true });
//     if (clientCount >= 10) {
//       throw new Error('Maximum OAuth clients exceeded');
//     }

//     // Validate redirect URIs
//     for (const uri of redirectUris) {
//       if (!validator.isURL(uri)) {
//         throw new Error(`Invalid redirect URI: ${uri}`);
//       }
//     }

//     const { secret, hashedSecret } = await this.generateClientSecret();
//     const client = new this({
//       userId,
//       name,
//       redirectUris,
//       grantTypes,
//       scopes,
//       clientSecret: hashedSecret,
//       metadata,
//     });

//     await client.save();
//     await redisClient.setex(this.getCacheKey(client.clientId), 3600, JSON.stringify(client.toObject()));

//     await AuditLog.logAction({
//       userId,
//       action: 'API_KEY_CREATED',
//       status: 'SUCCESS',
//       severity: 'MEDIUM',
//       metadata: { clientId: client.clientId, clientName: name },
//     });

//     userEmitter.emit('oauth:created', {
//       clientId: client.clientId,
//       userId,
//       name,
//       timestamp: new Date(),
//     });

//     return { clientId: client.clientId, clientSecret: secret, expiresAt: client.expiresAt };
//   } catch (error) {
//     logger.error('OAuth client creation failed', { error: error.message, userId });
//     throw error;
//   }
// };

// // Validate client credentials
// OAuthClientSchema.statics.validateClient = async function (clientId, clientSecret, redirectUri) {
//   try {
//     const cacheKey = this.getCacheKey(clientId);
//     const cached = await redisClient.get(cacheKey);
//     if (cached) {
//       const client = JSON.parse(cached);
//       if (!client.isActive) throw new Error('Client is revoked');
//       const hashedSecret = crypto
//         .createHash('sha256')
//         .update(clientSecret + process.env.OAUTH_CLIENT_SALT)
//         .digest('hex');
//       if (client.clientSecret !== hashedSecret) throw new Error('Invalid client secret');
//       if (redirectUri && !client.redirectUris.includes(redirectUri)) throw new Error('Invalid redirect URI');
//       return client;
//     }

//     const client = await this.findOne({ clientId, isActive: true }).select('+clientSecret');
//     if (!client) throw new Error('Client not found or revoked');

//     const hashedSecret = crypto
//       .createHash('sha256')
//       .update(clientSecret + process.env.OAUTH_CLIENT_SALT)
//       .digest('hex');
//     if (client.clientSecret !== hashedSecret) throw new Error('Invalid client secret');

//     if (redirectUri && !client.redirectUris.includes(redirectUri)) throw new Error('Invalid redirect URI');

//     // Rate limiting
//     if (client.rateLimit.lastRequest) {
//       const timeDiff = (new Date() - client.rateLimit.lastRequest) / 1000 / 60;
//       if (timeDiff < 1) {
//         client.rateLimit.requestCount += 1;
//         if (client.rateLimit.requestCount > client.rateLimit.requestsPerMinute) {
//           throw new Error('Rate limit exceeded');
//         }
//       } else {
//         client.rateLimit.requestCount = 1;
//       }
//     } else {
//       client.rateLimit.requestCount = 1;
//     }
//     client.rateLimit.lastRequest = new Date();
//     await client.save();

//     await redisClient.setex(cacheKey, 3600, JSON.stringify(client.toObject()));
//     return client;
//   } catch (error) {
//     logger.error('OAuth client validation failed', { error: error.message, clientId });
//     throw error;
//   }
// };

// // Revoke client
// OAuthClientSchema.methods.revoke = async function (reason = 'user_request') {
//   try {
//     if (!this.isActive) return this;

//     this.isActive = false;
//     this.revokedAt = new Date();
//     this.revokedReason = reason;
//     await this.save();

//     await redisClient.del(this.constructor.getCacheKey(this.clientId));

//     await AuditLog.logAction({
//       userId: this.userId,
//       action: 'API_KEY_REVOKED',
//       status: 'SUCCESS',
//       severity: 'MEDIUM',
//       metadata: { clientId: this.clientId, reason },
//     });

//     userEmitter.emit('oauth:revoked', {
//       clientId: this.clientId,
//       userId: this.userId,
//       reason,
//       timestamp: new Date(),
//     });

//     return this;
//   } catch (error) {
//     logger.error('OAuth client revocation failed', { error: error.message, clientId: this.clientId });
//     throw error;
//   }
// };

// // Update client
// OAuthClientSchema.statics.updateClient = async function (clientId, updates) {
//   try {
//     const allowedUpdates = ['name', 'redirectUris', 'grantTypes', 'scopes', 'metadata'];
//     const filteredUpdates = Object.keys(updates)
//       .filter((key) => allowedUpdates.includes(key))
//       .reduce((obj, key) => ({ ...obj, [key]: updates[key] }), {});

//     if (filteredUpdates.redirectUris) {
//       for (const uri of filteredUpdates.redirectUris) {
//         if (!validator.isURL(uri)) {
//           throw new Error(`Invalid redirect URI: ${uri}`);
//         }
//       }
//     }

//     const client = await this.findOneAndUpdate(
//       { clientId, isActive: true },
//       { $set: filteredUpdates },
//       { new: true }
//     );

//     if (!client) throw new Error('Client not found or revoked');

//     await redisClient.setex(this.getCacheKey(clientId), 3600, JSON.stringify(client.toObject()));

//     await AuditLog.logAction({
//       userId: client.userId,
//       action: 'SETTINGS_CHANGE',
//       status: 'SUCCESS',
//       severity: 'LOW',
//       metadata: { clientId, updates: Object.keys(filteredUpdates) },
//     });

//     userEmitter.emit('oauth:updated', {
//       clientId,
//       userId: client.userId,
//       updates: Object.keys(filteredUpdates),
//       timestamp: new Date(),
//     });

//     return client;
//   } catch (error) {
//     logger.error('OAuth client update failed', { error: error.message, clientId });
//     throw error;
//   }
// };

// // Get user clients
// OAuthClientSchema.statics.getUserClients = async function (userId, { limit = 10 } = {}) {
//   try {
//     const clients = await this.find({ userId, isActive: true })
//       .sort({ createdAt: -1 })
//       .limit(limit)
//       .lean();

//     return clients.map((client) => ({
//       clientId: client.clientId,
//       name: client.name,
//       redirectUris: client.redirectUris,
//       grantTypes: client.grantTypes,
//       scopes: client.scopes,
//       createdAt: client.createdAt,
//       expiresAt: client.expiresAt,
//     }));
//   } catch (error) {
//     logger.error('User clients retrieval failed', { error: error.message, userId });
//     throw error;
//   }
// };

// const OAuthClient = mongoose.model('OAuthClient', OAuthClientSchema);

// export default OAuthClient;



/**
 * OAuthClient.js
 * Professional-level OAuth 2.0 client configuration model for auth-service-phase3-kafka
 * Manages OAuth client credentials and settings for secure API access
 * Compliant with RFC 6749, 6750, 6819
 */

import mongoose from 'mongoose';
import crypto from 'crypto';
import validator from 'validator';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import AuditLog from './AuditLog.js';

// OAuth Client Schema
const OAuthClientSchema = new mongoose.Schema(
  {
    clientId: {
      type: String,
      required: [true, 'Client ID is required'],
      unique: true,
      index: true,
      default: () => crypto.randomBytes(16).toString('hex'),
    },
    clientSecret: {
      type: String, // Hashed secret
      required: [true, 'Client secret is required'],
      select: false,
    },
    userId: {
      type: String, // Reference to User.userId (UUID string)
      required: [true, 'User ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Client name is required'],
      trim: true,
      maxlength: 100,
    },
    redirectUris: [
      {
        type: String,
        required: true,
        validate: [validator.isURL, 'Invalid redirect URI'],
      },
    ],
    grantTypes: [
      {
        type: String,
        enum: ['authorization_code', 'client_credentials', 'refresh_token'],
        default: ['authorization_code'],
      },
    ],
    scopes: [
      {
        type: String,
        enum: ['read:profile', 'write:profile', 'read:data', 'write:data', 'api:limited'],
        default: ['read:profile'],
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    revokedAt: Date,
    revokedReason: {
      type: String,
      enum: ['user_request', 'security_breach', 'admin_action'],
    },
    rateLimit: {
      requestsPerMinute: { type: Number, default: 100 },
      lastRequest: Date,
      requestCount: { type: Number, default: 0 },
    },
    metadata: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
    },
    expiresAt: {
      type: Date,
      index: { expireAfterSeconds: 0 },
      default: () => new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year default
    },
  },
  {
    timestamps: true,
    collection: 'oauth_clients',
    shardKey: { clientId: 'hashed' }, // Hashed sharding for scalability
  }
);

// Optimized indexes
OAuthClientSchema.index({ userId: 1, isActive: 1 });
OAuthClientSchema.index({ clientId: 1, createdAt: -1 });

// Generate client secret
OAuthClientSchema.statics.generateClientSecret = async function () {
  const secret = (await crypto.randomBytes(32)).toString('hex');
  const hashedSecret = crypto
    .createHash('sha256')
    .update(secret + process.env.OAUTH_CLIENT_SALT)
    .digest('hex');
  return { secret, hashedSecret };
};

// Create OAuth client
OAuthClientSchema.statics.createClient = async function (userId, name, redirectUris, options = {}) {
  try {
    const { grantTypes = ['authorization_code'], scopes = ['read:profile'], metadata = {} } = options;

    // Rate limiting: max 10 clients per user
    const clientCount = await this.countDocuments({ userId, isActive: true });
    if (clientCount >= 10) {
      throw new Error('Maximum OAuth clients exceeded');
    }

    // Validate redirect URIs
    for (const uri of redirectUris) {
      if (!validator.isURL(uri)) {
        throw new Error(`Invalid redirect URI: ${uri}`);
      }
    }

    const { secret, hashedSecret } = await this.generateClientSecret();
    const client = new this({
      userId,
      name,
      redirectUris,
      grantTypes,
      scopes,
      clientSecret: hashedSecret,
      metadata,
    });

    await client.save();

    await AuditLog.logAction({
      userId,
      action: 'API_KEY_CREATED',
      status: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { clientId: client.clientId, clientName: name },
    });

    userEmitter.emit('oauth:created', {
      clientId: client.clientId,
      userId,
      name,
      timestamp: new Date(),
    });

    return { clientId: client.clientId, clientSecret: secret, expiresAt: client.expiresAt };
  } catch (error) {
    logger.error('OAuth client creation failed', { error: error.message, userId });
    throw error;
  }
};

// Validate client credentials
OAuthClientSchema.statics.validateClient = async function (clientId, clientSecret, redirectUri) {
  try {
    const client = await this.findOne({ clientId, isActive: true }).select('+clientSecret');
    if (!client) throw new Error('Client not found or revoked');

    const hashedSecret = crypto
      .createHash('sha256')
      .update(clientSecret + process.env.OAUTH_CLIENT_SALT)
      .digest('hex');
    if (client.clientSecret !== hashedSecret) throw new Error('Invalid client secret');

    if (redirectUri && !client.redirectUris.includes(redirectUri)) throw new Error('Invalid redirect URI');

    // Rate limiting
    if (client.rateLimit.lastRequest) {
      const timeDiff = (new Date() - client.rateLimit.lastRequest) / 1000 / 60;
      if (timeDiff < 1) {
        client.rateLimit.requestCount += 1;
        if (client.rateLimit.requestCount > client.rateLimit.requestsPerMinute) {
          throw new Error('Rate limit exceeded');
        }
      } else {
        client.rateLimit.requestCount = 1;
      }
    } else {
      client.rateLimit.requestCount = 1;
    }
    client.rateLimit.lastRequest = new Date();
    await client.save();

    return client;
  } catch (error) {
    logger.error('OAuth client validation failed', { error: error.message, clientId });
    throw error;
  }
};

// Revoke client
OAuthClientSchema.methods.revoke = async function (reason = 'user_request') {
  try {
    if (!this.isActive) return this;

    this.isActive = false;
    this.revokedAt = new Date();
    this.revokedReason = reason;
    await this.save();

    await AuditLog.logAction({
      userId: this.userId,
      action: 'API_KEY_REVOKED',
      status: 'SUCCESS',
      severity: 'MEDIUM',
      metadata: { clientId: this.clientId, reason },
    });

    userEmitter.emit('oauth:revoked', {
      clientId: this.clientId,
      userId: this.userId,
      reason,
      timestamp: new Date(),
    });

    return this;
  } catch (error) {
    logger.error('OAuth client revocation failed', { error: error.message, clientId: this.clientId });
    throw error;
  }
};

// Update client
OAuthClientSchema.statics.updateClient = async function (clientId, updates) {
  try {
    const allowedUpdates = ['name', 'redirectUris', 'grantTypes', 'scopes', 'metadata'];
    const filteredUpdates = Object.keys(updates)
      .filter((key) => allowedUpdates.includes(key))
      .reduce((obj, key) => ({ ...obj, [key]: updates[key] }), {});

    if (filteredUpdates.redirectUris) {
      for (const uri of filteredUpdates.redirectUris) {
        if (!validator.isURL(uri)) {
          throw new Error(`Invalid redirect URI: ${uri}`);
        }
      }
    }

    const client = await this.findOneAndUpdate(
      { clientId, isActive: true },
      { $set: filteredUpdates },
      { new: true }
    );

    if (!client) throw new Error('Client not found or revoked');

    await AuditLog.logAction({
      userId: client.userId,
      action: 'SETTINGS_CHANGE',
      status: 'SUCCESS',
      severity: 'LOW',
      metadata: { clientId, updates: Object.keys(filteredUpdates) },
    });

    userEmitter.emit('oauth:updated', {
      clientId,
      userId: client.userId,
      updates: Object.keys(filteredUpdates),
      timestamp: new Date(),
    });

    return client;
  } catch (error) {
    logger.error('OAuth client update failed', { error: error.message, clientId });
    throw error;
  }
};

// Get user clients
OAuthClientSchema.statics.getUserClients = async function (userId, { limit = 10 } = {}) {
  try {
    const clients = await this.find({ userId, isActive: true })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return clients.map((client) => ({
      clientId: client.clientId,
      name: client.name,
      redirectUris: client.redirectUris,
      grantTypes: client.grantTypes,
      scopes: client.scopes,
      createdAt: client.createdAt,
      expiresAt: client.expiresAt,
    }));
  } catch (error) {
    logger.error('User clients retrieval failed', { error: error.message, userId });
    throw error;
  }
};

const OAuthClient = mongoose.model('OAuthClient', OAuthClientSchema);

export default OAuthClient;