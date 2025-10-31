 
// /**
//  * user.service.js
//  * Professional-level user management service for auth-service-phase3-kafka
//  * Handles user profile, sessions, devices, OAuth clients, and account operations
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import validator from 'validator';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import {
//   User,
//   Session,
//   UserProfile,
//   MFAToken,
//   RefreshToken,
//   AuditLog,
//   OAuthClient,
//   LoginAttempt,
//   Device,
// } from '../models/index.js';

// // Redis client
// // const redisClient = new Redis(redisConfig.clusterNodes, {
//   // redisOptions: {
//     // password: redisConfig.password,
// //     maxRetriesPerRequest: 10,
// //     retryStrategy: (times) => {
// //       const delay = Math.min(times * 100, 3000);
//       // logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
// //       if (times > 10) {
//         // logger.error('Redis retry time exhausted');
// //         return null;
// //       }
// //       return delay;
// //     },
// //   },
// // });

// class UserService {
//   // Update user profile
//   static async updateProfile(userId, updates, ipAddress, deviceId) {
//     try {
//       const allowedUpdates = ['firstName', 'lastName', 'phoneNumber', 'dateOfBirth', 'address', 'metadata'];
//       const filteredUpdates = Object.keys(updates)
//         .filter((key) => allowedUpdates.includes(key))
//         .reduce((obj, key) => ({ ...obj, [key]: updates[key] }), {});

//       // Validate inputs
//       if (filteredUpdates.phoneNumber && !validator.isMobilePhone(filteredUpdates.phoneNumber)) {
//         throw new Error('Invalid phone number');
//       }
//       if (filteredUpdates.dateOfBirth && !validator.isDate(filteredUpdates.dateOfBirth)) {
//         throw new Error('Invalid date of birth');
//       }

//       const profile = await UserProfile.findOneAndUpdate(
//         { userId },
//         { $set: filteredUpdates },
//         { new: true }
//       );
//       if (!profile) throw new Error('User profile not found');

//       // await redisClient.del(UserProfile.getCacheKey(userId));

//       await AuditLog.logAction({
//         userId,
//         action: 'PROFILE_UPDATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { updates: Object.keys(filteredUpdates), deviceId },
//       });

//       userEmitter.emit('profile:updated', {
//         userId,
//         updates: Object.keys(filteredUpdates),
//         timestamp: new Date(),
//       });

//       return profile;
//     } catch (error) {
//       logger.error('Profile update failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get user profile
//   static async getProfile(userId) {
//     try {
//       const profile = await UserProfile.findByUserIdCached(userId);
//       if (!profile) throw new Error('User profile not found');

//       return {
//         userId: profile.userId,
//         firstName: profile.firstName,
//         lastName: profile.lastName,
//         phoneNumber: profile.phoneNumber,
//         dateOfBirth: profile.dateOfBirth,
//         address: profile.address,
//         createdAt: profile.createdAt,
//         updatedAt: profile.updatedAt,
//       };
//     } catch (error) {
//       logger.error('Profile retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Revoke all sessions
//   static async revokeAllSessions(userId, ipAddress, deviceId, reason = 'user_request') {
//     try {
//       const sessions = await Session.find({ userId, isActive: true });
//       for (const session of sessions) {
//         await session.revoke(reason);
//       }

//       await AuditLog.logAction({
//         userId,
//         action: 'ALL_SESSIONS_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId, sessionCount: sessions.length },
//       });

//       userEmitter.emit('sessions:revoked', {
//         userId,
//         reason,
//         timestamp: new Date(),
//       });

//       return { success: true, revokedCount: sessions.length };
//     } catch (error) {
//       logger.error('Session revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Revoke specific session
//   static async revokeSession(userId, sessionId, ipAddress, deviceId) {
//     try {
//       const session = await Session.findOne({ sessionId, userId, isActive: true });
//       if (!session) throw new Error('Session not found or already revoked');

//       await session.revoke('user_request');

//       await AuditLog.logAction({
//         userId,
//         action: 'SESSION_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { sessionId, deviceId },
//       });

//       userEmitter.emit('session:revoked', {
//         userId,
//         sessionId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Single session revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Revoke specific device
//   static async revokeDevice(userId, deviceId, ipAddress) {
//     try {
//       const device = await Device.findOne({ deviceId, userId, isActive: true });
//       if (!device) throw new Error('Device not found or already revoked');

//       await device.revoke('user_request');

//       // Revoke associated sessions
//       await Session.updateMany(
//         { userId, deviceId, isActive: true },
//         { isActive: false, endedAt: new Date(), endReason: 'device_revoked' }
//       );

//       await AuditLog.logAction({
//         userId,
//         action: 'DEVICE_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId },
//       });

//       userEmitter.emit('device:revoked', {
//         userId,
//         deviceId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Device revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Create OAuth client
//   static async createOAuthClient(userId, name, redirectUris, options = {}, ipAddress) {
//     try {
//       const { clientId, clientSecret } = await OAuthClient.createClient(userId, name, redirectUris, options);

//       await AuditLog.logAction({
//         userId,
//         action: 'OAUTH_CLIENT_CREATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { clientId, clientName: name },
//       });

//       userEmitter.emit('oauth:created', {
//         userId,
//         clientId,
//         name,
//         timestamp: new Date(),
//       });

//       return { clientId, clientSecret };
//     } catch (error) {
//       logger.error('OAuth client creation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Revoke OAuth client
//   static async revokeOAuthClient(userId, clientId, ipAddress) {
//     try {
//       const client = await OAuthClient.findOne({ clientId, userId, isActive: true });
//       if (!client) throw new Error('OAuth client not found or already revoked');

//       await client.revoke('user_request');

//       await AuditLog.logAction({
//         userId,
//         action: 'OAUTH_CLIENT_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { clientId },
//       });

//       userEmitter.emit('oauth:revoked', {
//         userId,
//         clientId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('OAuth client revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Enable MFA
//   static async enableMFA(userId, method, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');
//       if (user.mfaEnabled) throw new Error('MFA already enabled');

//       const mfaToken = await MFAToken.generateToken(userId, method);
//       user.mfaEnabled = true;
//       user.mfaMethod = method;
//       await user.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_ENABLED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { method, deviceId },
//       });

//       userEmitter.emit('mfa:enabled', {
//         userId,
//         method,
//         timestamp: new Date(),
//       });

//       return { mfaToken };
//     } catch (error) {
//       logger.error('MFA enable failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Disable MFA
//   static async disableMFA(userId, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');
//       if (!user.mfaEnabled) throw new Error('MFA not enabled');

//       user.mfaEnabled = false;
//       user.mfaMethod = null;
//       await user.save();

//       await MFAToken.deleteMany({ userId });

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_DISABLED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId },
//       });

//       userEmitter.emit('mfa:disabled', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('MFA disable failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Delete user account
//   static async deleteAccount(userId, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');

//       // Soft delete user
//       user.isActive = false;
//       user.deletedAt = new Date();
//       await user.save();

//       // Delete related data
//       await UserProfile.deleteOne({ userId });
//       await Session.updateMany({ userId, isActive: true }, { isActive: false, endedAt: new Date() });
//       await RefreshToken.deleteMany({ userId });
//       await MFAToken.deleteMany({ userId });
//       await OAuthClient.updateMany({ userId, isActive: true }, { isActive: false, revokedAt: new Date() });
//       await Device.updateMany({ userId, isActive: true }, { isActive: false, revokedAt: new Date() });
//       await PasswordHistory.deleteMany({ userId });

//       // await redisClient.del(UserProfile.getCacheKey(userId));
//       // await redisClient.del(`block:${userId}`);
//       // await redisClient.del(`rate_limit:login:${userId}:*`);

//       await AuditLog.logAction({
//         userId,
//         action: 'ACCOUNT_DELETED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'HIGH',
//         metadata: { deviceId },
//       });

//       userEmitter.emit('account:deleted', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Account deletion failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get user OAuth clients
//   static async getOAuthClients(userId, { limit = 10 } = {}) {
//     try {
//       const clients = await OAuthClient.getUserClients(userId, { limit });
//       return clients;
//     } catch (error) {
//       logger.error('OAuth clients retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get login attempt history
//   static async getLoginAttempts(userId, { limit = 10 } = {}) {
//     try {
//       const attempts = await LoginAttempt.getRecentAttempts(userId, { limit });
//       return attempts;
//     } catch (error) {
//       logger.error('Login attempts retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default UserService;
 



/**
 * user.service.js
 * Professional-level user management service for auth-service-phase3-kafka
 * Handles user profile, sessions, devices, OAuth clients, and account operations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import validator from 'validator';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import {
  User,
  Session,
  UserProfile,
  MFAToken,
  RefreshToken,
  AuditLog,
  OAuthClient,
  LoginAttempt,
  Device,
  PasswordHistory,
} from '../models/index.js';

class UserService {
  // Update user profile
  static async updateProfile(userId, updates, ipAddress, deviceId) {
    try {
      const allowedUpdates = ['firstName', 'lastName', 'phoneNumber', 'dateOfBirth', 'address', 'metadata'];
      const filteredUpdates = Object.keys(updates)
        .filter((key) => allowedUpdates.includes(key))
        .reduce((obj, key) => ({ ...obj, [key]: updates[key] }), {});

      if (filteredUpdates.phoneNumber && !validator.isMobilePhone(filteredUpdates.phoneNumber)) {
        throw new Error('Invalid phone number');
      }
      if (filteredUpdates.dateOfBirth && !validator.isDate(filteredUpdates.dateOfBirth)) {
        throw new Error('Invalid date of birth');
      }

      const profile = await UserProfile.findOneAndUpdate(
        { userId },
        { $set: filteredUpdates },
        { new: true }
      );
      if (!profile) throw new Error('User profile not found');

      await AuditLog.logAction({
        userId,
        action: 'PROFILE_UPDATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { updates: Object.keys(filteredUpdates), deviceId },
      });

      userEmitter.emit('profile:updated', {
        userId,
        updates: Object.keys(filteredUpdates),
        timestamp: new Date(),
      });

      return profile;
    } catch (error) {
      logger.error('Profile update failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get user profile
  static async getProfile(userId) {
    try {
      const profile = await UserProfile.findByUserIdCached(userId); // Should handle cache internally if implemented
      if (!profile) throw new Error('User profile not found');

      return {
        userId: profile.userId,
        firstName: profile.firstName,
        lastName: profile.lastName,
        phoneNumber: profile.phoneNumber,
        dateOfBirth: profile.dateOfBirth,
        address: profile.address,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
      };
    } catch (error) {
      logger.error('Profile retrieval failed', { error: error.message, userId });
      throw error;
    }
  }

  // Revoke all sessions
  static async revokeAllSessions(userId, ipAddress, deviceId, reason = 'user_request') {
    try {
      const sessions = await Session.find({ userId, isActive: true });
      for (const session of sessions) {
        await session.revoke(reason);
      }

      await AuditLog.logAction({
        userId,
        action: 'ALL_SESSIONS_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { deviceId, sessionCount: sessions.length },
      });

      userEmitter.emit('sessions:revoked', {
        userId,
        reason,
        timestamp: new Date(),
      });

      return { success: true, revokedCount: sessions.length };
    } catch (error) {
      logger.error('Session revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Revoke specific session
  static async revokeSession(userId, sessionId, ipAddress, deviceId) {
    try {
      const session = await Session.findOne({ sessionId, userId, isActive: true });
      if (!session) throw new Error('Session not found or already revoked');

      await session.revoke('user_request');

      await AuditLog.logAction({
        userId,
        action: 'SESSION_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { sessionId, deviceId },
      });

      userEmitter.emit('session:revoked', {
        userId,
        sessionId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Single session revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Revoke specific device
  static async revokeDevice(userId, deviceId, ipAddress) {
    try {
      const device = await Device.findOne({ deviceId, userId, isActive: true });
      if (!device) throw new Error('Device not found or already revoked');

      await device.revoke('user_request');

      await Session.updateMany(
        { userId, deviceId, isActive: true },
        { isActive: false, endedAt: new Date(), endReason: 'device_revoked' }
      );

      await AuditLog.logAction({
        userId,
        action: 'DEVICE_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { deviceId },
      });

      userEmitter.emit('device:revoked', {
        userId,
        deviceId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Device revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Create OAuth client
  static async createOAuthClient(userId, name, redirectUris, options = {}, ipAddress) {
    try {
      const { clientId, clientSecret } = await OAuthClient.createClient(userId, name, redirectUris, options);

      await AuditLog.logAction({
        userId,
        action: 'OAUTH_CLIENT_CREATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { clientId, clientName: name },
      });

      userEmitter.emit('oauth:created', {
        userId,
        clientId,
        name,
        timestamp: new Date(),
      });

      return { clientId, clientSecret };
    } catch (error) {
      logger.error('OAuth client creation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Revoke OAuth client
  static async revokeOAuthClient(userId, clientId, ipAddress) {
    try {
      const client = await OAuthClient.findOne({ clientId, userId, isActive: true });
      if (!client) throw new Error('OAuth client not found or already revoked');

      await client.revoke('user_request');

      await AuditLog.logAction({
        userId,
        action: 'OAUTH_CLIENT_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { clientId },
      });

      userEmitter.emit('oauth:revoked', {
        userId,
        clientId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('OAuth client revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Enable MFA
  static async enableMFA(userId, method, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId);
      if (!user) throw new Error('User not found');
      if (user.mfaEnabled) throw new Error('MFA already enabled');

      const mfaToken = await MFAToken.generateToken(userId, method);
      user.mfaEnabled = true;
      user.mfaMethod = method;
      await user.save();

      await AuditLog.logAction({
        userId,
        action: 'MFA_ENABLED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { method, deviceId },
      });

      userEmitter.emit('mfa:enabled', {
        userId,
        method,
        timestamp: new Date(),
      });

      return { mfaToken };
    } catch (error) {
      logger.error('MFA enable failed', { error: error.message, userId });
      throw error;
    }
  }

  // Disable MFA
  static async disableMFA(userId, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId);
      if (!user) throw new Error('User not found');
      if (!user.mfaEnabled) throw new Error('MFA not enabled');

      user.mfaEnabled = false;
      user.mfaMethod = null;
      await user.save();

      await MFAToken.deleteMany({ userId });

      await AuditLog.logAction({
        userId,
        action: 'MFA_DISABLED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { deviceId },
      });

      userEmitter.emit('mfa:disabled', {
        userId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('MFA disable failed', { error: error.message, userId });
      throw error;
    }
  }

  // Delete user account
  static async deleteAccount(userId, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId);
      if (!user) throw new Error('User not found');

      user.isActive = false;
      user.deletedAt = new Date();
      await user.save();

      await UserProfile.deleteOne({ userId });
      await Session.updateMany({ userId, isActive: true }, { isActive: false, endedAt: new Date() });
      await RefreshToken.deleteMany({ userId });
      await MFAToken.deleteMany({ userId });
      await OAuthClient.updateMany({ userId, isActive: true }, { isActive: false, revokedAt: new Date() });
      await Device.updateMany({ userId, isActive: true }, { isActive: false, revokedAt: new Date() });
      await PasswordHistory.deleteMany({ userId });

      await AuditLog.logAction({
        userId,
        action: 'ACCOUNT_DELETED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { deviceId },
      });

      userEmitter.emit('account:deleted', {
        userId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Account deletion failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get user OAuth clients
  static async getOAuthClients(userId, { limit = 10 } = {}) {
    try {
      const clients = await OAuthClient.getUserClients(userId, { limit });
      return clients;
    } catch (error) {
      logger.error('OAuth clients retrieval failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get login attempt history
  static async getLoginAttempts(userId, { limit = 10 } = {}) {
    try {
      const attempts = await LoginAttempt.getRecentAttempts(userId, { limit });
      return attempts;
    } catch (error) {
      logger.error('Login attempts retrieval failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default UserService;
