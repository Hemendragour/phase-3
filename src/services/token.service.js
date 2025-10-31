 
// /**
//  * token.service.js
//  * Professional-level token management service for auth-service-phase3-kafka
//  * Handles access and refresh token operations
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import jwt from 'jsonwebtoken';
// import crypto from 'crypto';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { RefreshToken, Device, AuditLog, LoginAttempt } from '../models/index.js';
// import tokenConfig from '../config/security/token.config.js';

// // Redis client
// // // // const redisClient = new Redis(redisConfig.clusterNodes, {
//   // redisOptions: {
//     // password: redisConfig.password,
// //     maxRetriesPerRequest: 10,
// //     retryStrategy: (times) => {
// //       const delay = Math.min(times * 100, 3000);
// //       // logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
// //       if (times > 10) {
// //         // logger.error('Redis retry time exhausted');
// //         return null;
// //       }
// //       return delay;
// //     },
// //   },
// // });

// class TokenService {
//   // Generate access token
//   static generateAccessToken(userId, deviceId, sessionId) {
//     return jwt.sign(
//       { userId, deviceId, sessionId, type: 'access' },
//       tokenConfig.accessTokenSecret,
//       { expiresIn: tokenConfig.accessTokenExpiry }
//     );
//   }

//   // Generate refresh token
//   static generateRefreshToken(userId, deviceId, sessionId) {
//     return jwt.sign(
//       { userId, deviceId, sessionId, type: 'refresh' },
//       tokenConfig.refreshTokenSecret,
//       { expiresIn: tokenConfig.refreshTokenExpiry }
//     );
//   }

//   // Create token pair (access + refresh)
//   static async createTokenPair(userId, deviceId, ipAddress) {
//     try {
//       const device = await Device.validateDevice(deviceId);
//       if (!device || device.userId !== userId) throw new Error('Invalid device');

//       const sessionId = crypto.randomBytes(16).toString('hex');
//       const accessToken = this.generateAccessToken(userId, deviceId, sessionId);
//       const refreshToken = this.generateRefreshToken(userId, deviceId, sessionId);

//       const refreshTokenDoc = new RefreshToken({
//         userId,
//         deviceId,
//         sessionId,
//         tokenHash: crypto.createHash('sha256').update(refreshToken).digest('hex'),
//       });
//       await refreshTokenDoc.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'TOKEN_PAIR_CREATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { deviceId, sessionId },
//       });

//       userEmitter.emit('token:created', {
//         userId,
//         sessionId,
//         deviceId,
//         timestamp: new Date(),
//       });

//       return { accessToken, refreshToken, sessionId };
//     } catch (error) {
//       logger.error('Token pair creation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Validate access token
//   static async validateAccessToken(token, ipAddress) {
//     try {
//       const payload = jwt.verify(token, tokenConfig.accessTokenSecret);
//       if (payload.type !== 'access') throw new Error('Invalid token type');

//       const device = await Device.validateDevice(payload.deviceId);
//       if (!device || device.userId !== payload.userId) throw new Error('Invalid device');

//       // await redisClient.setex(`token:${payload.sessionId}`, 3600, JSON.stringify(payload));

//       return { userId: payload.userId, deviceId: payload.deviceId, sessionId: payload.sessionId };
//     } catch (error) {
//       await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
//         failureReason: 'invalid_token',
//         metadata: { tokenType: 'access' },
//       });
//       logger.error('Access token validation failed', { error: error.message });
//       throw error;
//     }
//   }

//   // Refresh token pair
//   static async refreshTokenPair(refreshToken, ipAddress, deviceId) {
//     try {
//       const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
//       const tokenDoc = await RefreshToken.validateToken(tokenHash);
//       if (!tokenDoc) throw new Error('Invalid refresh token');

//       const device = await Device.validateDevice(deviceId);
//       if (!device || device.userId !== tokenDoc.userId) throw new Error('Invalid device');

//       const sessionId = crypto.randomBytes(16).toString('hex');
//       const newAccessToken = this.generateAccessToken(tokenDoc.userId, deviceId, sessionId);
//       const newRefreshToken = this.generateRefreshToken(tokenDoc.userId, deviceId, sessionId);

//       // Invalidate old refresh token
//       tokenDoc.isActive = false;
//       tokenDoc.revokedAt = new Date();
//       tokenDoc.revokedReason = 'token_refreshed';
//       await tokenDoc.save();

//       // Create new refresh token
//       const newTokenDoc = new RefreshToken({
//         userId: tokenDoc.userId,
//         deviceId,
//         sessionId,
//         tokenHash: crypto.createHash('sha256').update(newRefreshToken).digest('hex'),
//       });
//       await newTokenDoc.save();

//       await AuditLog.logAction({
//         userId: tokenDoc.userId,
//         action: 'TOKEN_REFRESHED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { deviceId, sessionId },
//       });

//       userEmitter.emit('token:refreshed', {
//         userId: tokenDoc.userId,
//         sessionId,
//         deviceId,
//         timestamp: new Date(),
//       });

//       return { accessToken: newAccessToken, refreshToken: newRefreshToken, sessionId };
//     } catch (error) {
//       await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
//         failureReason: 'invalid_token',
//         metadata: { tokenType: 'refresh' },
//       });
//       logger.error('Token refresh failed', { error: error.message, deviceId });
//       throw error;
//     }
//   }

//   // Revoke refresh token
//   static async revokeRefreshToken(tokenHash, userId, ipAddress) {
//     try {
//       const tokenDoc = await RefreshToken.findOne({ tokenHash, userId, isActive: true });
//       if (!tokenDoc) throw new Error('Refresh token not found or already revoked');

//       tokenDoc.isActive = false;
//       tokenDoc.revokedAt = new Date();
//       tokenDoc.revokedReason = 'user_request';
//       await tokenDoc.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'REFRESH_TOKEN_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { sessionId: tokenDoc.sessionId },
//       });

//       userEmitter.emit('token:revoked', {
//         userId,
//         sessionId: tokenDoc.sessionId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Refresh token revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Revoke all refresh tokens for user
//   static async revokeAllRefreshTokens(userId, ipAddress) {
//     try {
//       const tokens = await RefreshToken.find({ userId, isActive: true });
//       for (const token of tokens) {
//         token.isActive = false;
//         token.revokedAt = new Date();
//         token.revokedReason = 'user_request';
//         await token.save();
//       }

//       await AuditLog.logAction({
//         userId,
//         action: 'ALL_REFRESH_TOKENS_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { tokenCount: tokens.length },
//       });

//       userEmitter.emit('tokens:revoked', {
//         userId,
//         tokenCount: tokens.length,
//         timestamp: new Date(),
//       });

//       return { success: true, revokedCount: tokens.length };
//     } catch (error) {
//       logger.error('All refresh tokens revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default TokenService;
 



/**
 * token.service.js
 * Professional-level token management service for auth-service-phase3-kafka
 * Handles access and refresh token operations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { RefreshToken, Device, AuditLog, LoginAttempt } from '../models/index.js';
import tokenConfig from '../config/security/token.config.js';

class TokenService {
  // Generate access token
  static generateAccessToken(userId, deviceId, sessionId) {
    return jwt.sign(
      { userId, deviceId, sessionId, type: 'access' },
      tokenConfig.accessTokenSecret,
      { expiresIn: tokenConfig.accessTokenExpiry }
    );
  }

  // Generate refresh token
  static generateRefreshToken(userId, deviceId, sessionId) {
    return jwt.sign(
      { userId, deviceId, sessionId, type: 'refresh' },
      tokenConfig.refreshTokenSecret,
      { expiresIn: tokenConfig.refreshTokenExpiry }
    );
  }

  // Create token pair (access + refresh)
  static async createTokenPair(userId, deviceId, ipAddress) {
    try {
      const device = await Device.validateDevice(deviceId);
      if (!device || device.userId !== userId) throw new Error('Invalid device');

      const sessionId = crypto.randomBytes(16).toString('hex');
      const accessToken = this.generateAccessToken(userId, deviceId, sessionId);
      const refreshToken = this.generateRefreshToken(userId, deviceId, sessionId);

      const refreshTokenDoc = new RefreshToken({
        userId,
        deviceId,
        sessionId,
        tokenHash: crypto.createHash('sha256').update(refreshToken).digest('hex'),
      });
      await refreshTokenDoc.save();

      await AuditLog.logAction({
        userId,
        action: 'TOKEN_PAIR_CREATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { deviceId, sessionId },
      });

      userEmitter.emit('token:created', {
        userId,
        sessionId,
        deviceId,
        timestamp: new Date(),
      });

      return { accessToken, refreshToken, sessionId };
    } catch (error) {
      logger.error('Token pair creation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Validate access token
  static async validateAccessToken(token, ipAddress) {
    try {
      const payload = jwt.verify(token, tokenConfig.accessTokenSecret);
      if (payload.type !== 'access') throw new Error('Invalid token type');

      const device = await Device.validateDevice(payload.deviceId);
      if (!device || device.userId !== payload.userId) throw new Error('Invalid device');

      return {
        userId: payload.userId,
        deviceId: payload.deviceId,
        sessionId: payload.sessionId,
      };
    } catch (error) {
      await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
        failureReason: 'invalid_token',
        metadata: { tokenType: 'access' },
      });
      logger.error('Access token validation failed', { error: error.message });
      throw error;
    }
  }

  // Refresh token pair
  static async refreshTokenPair(refreshToken, ipAddress, deviceId) {
    try {
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
      const tokenDoc = await RefreshToken.validateToken(tokenHash);
      if (!tokenDoc) throw new Error('Invalid refresh token');

      const device = await Device.validateDevice(deviceId);
      if (!device || device.userId !== tokenDoc.userId) throw new Error('Invalid device');

      const sessionId = crypto.randomBytes(16).toString('hex');
      const newAccessToken = this.generateAccessToken(tokenDoc.userId, deviceId, sessionId);
      const newRefreshToken = this.generateRefreshToken(tokenDoc.userId, deviceId, sessionId);

      // Invalidate old token
      tokenDoc.isActive = false;
      tokenDoc.revokedAt = new Date();
      tokenDoc.revokedReason = 'token_refreshed';
      await tokenDoc.save();

      // Store new refresh token
      const newTokenDoc = new RefreshToken({
        userId: tokenDoc.userId,
        deviceId,
        sessionId,
        tokenHash: crypto.createHash('sha256').update(newRefreshToken).digest('hex'),
      });
      await newTokenDoc.save();

      await AuditLog.logAction({
        userId: tokenDoc.userId,
        action: 'TOKEN_REFRESHED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { deviceId, sessionId },
      });

      userEmitter.emit('token:refreshed', {
        userId: tokenDoc.userId,
        sessionId,
        deviceId,
        timestamp: new Date(),
      });

      return { accessToken: newAccessToken, refreshToken: newRefreshToken, sessionId };
    } catch (error) {
      await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
        failureReason: 'invalid_token',
        metadata: { tokenType: 'refresh' },
      });
      logger.error('Token refresh failed', { error: error.message, deviceId });
      throw error;
    }
  }

  // Revoke refresh token
  static async revokeRefreshToken(tokenHash, userId, ipAddress) {
    try {
      const tokenDoc = await RefreshToken.findOne({ tokenHash, userId, isActive: true });
      if (!tokenDoc) throw new Error('Refresh token not found or already revoked');

      tokenDoc.isActive = false;
      tokenDoc.revokedAt = new Date();
      tokenDoc.revokedReason = 'user_request';
      await tokenDoc.save();

      await AuditLog.logAction({
        userId,
        action: 'REFRESH_TOKEN_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { sessionId: tokenDoc.sessionId },
      });

      userEmitter.emit('token:revoked', {
        userId,
        sessionId: tokenDoc.sessionId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Refresh token revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Revoke all refresh tokens for a user
  static async revokeAllRefreshTokens(userId, ipAddress) {
    try {
      const tokens = await RefreshToken.find({ userId, isActive: true });
      for (const token of tokens) {
        token.isActive = false;
        token.revokedAt = new Date();
        token.revokedReason = 'user_request';
        await token.save();
      }

      await AuditLog.logAction({
        userId,
        action: 'ALL_REFRESH_TOKENS_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { tokenCount: tokens.length },
      });

      userEmitter.emit('tokens:revoked', {
        userId,
        tokenCount: tokens.length,
        timestamp: new Date(),
      });

      return { success: true, revokedCount: tokens.length };
    } catch (error) {
      logger.error('All refresh tokens revocation failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default TokenService;
