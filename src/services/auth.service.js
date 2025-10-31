 
// /**
//  * auth.service.js
//  * Professional-level authentication service for auth-service-phase3-kafka
//  * Orchestrates authentication workflows using models, Redis, and Kafka
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import bcrypt from 'bcrypt';
// // import Redis from 'ioredis';
// import validator from 'validator';
// // import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import {
//   User,
//   Session,
//   UserProfile,
//   MFAToken,
//   RefreshToken,
//   AuditLog,
//   PasswordHistory,
//   OAuthClient,
//   LoginAttempt,
//   Device,
// } from '../models/index.js';

// // Redis client
// // const redisClient = new Redis(redisConfig.clusterNodes, {
// //   redisOptions: {
// //     password: redisConfig.password,
// //     maxRetriesPerRequest: 10,
// //     retryStrategy: (times) => {
// //       const delay = Math.min(times * 100, 3000);
// //       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
// //       if (times > 10) {
// //         logger.error('Redis retry time exhausted');
// //         return null;
// //       }
// //       return delay;
// //     },
// //   },
// // });

// class AuthService {
//   // Register a new user
//   static async register(email, password, profileData = {}, deviceData = {}) {
//     try {
//       if (!validator.isEmail(email)) throw new Error('Invalid email format');
//       if (password.length < 8) throw new Error('Password must be at least 8 characters');

//       const existingUser = await User.findOne({ email });
//       if (existingUser) throw new Error('Email already registered');

//       const hashedPassword = await bcrypt.hash(password, 12);
//       const user = new User({ email, password: hashedPassword });
//       await user.save();

//       const userProfile = new UserProfile({
//         userId: user.userId,
//         ...profileData,
//       });
//       await userProfile.save();

//       const device = await Device.registerDevice(user.userId, {
//         deviceType: deviceData.deviceType || 'unknown',
//         deviceName: deviceData.deviceName,
//         os: deviceData.os,
//         browser: deviceData.browser,
//         userAgent: deviceData.userAgent,
//       });

//       await AuditLog.logAction({
//         userId: user.userId,
//         action: 'USER_REGISTERED',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { email, deviceId: device.deviceId },
//       });

//       userEmitter.emit('user:registered', {
//         userId: user.userId,
//         email,
//         timestamp: new Date(),
//       });

//       return { userId: user.userId, email };
//     } catch (error) {
//       logger.error('User registration failed', { error: error.message, email });
//       throw error;
//     }
//   }

//   // Login user
//   static async login(email, password, ipAddress, deviceData = {}) {
//     try {
//       const user = await User.findOne({ email }).select('+password');
//       if (!user) {
//         await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
//           userAgent: deviceData.userAgent,
//           failureReason: 'invalid_credentials',
//         });
//         throw new Error('Invalid credentials');
//       }

//       if (await LoginAttempt.isBlocked(user.userId, ipAddress)) {
//         await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'blocked', {
//           userAgent: deviceData.userAgent,
//           failureReason: 'account_locked',
//         });
//         throw new Error('Account is locked');
//       }

//       const isPasswordValid = await bcrypt.compare(password, user.password);
//       if (!isPasswordValid) {
//         await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'failed', {
//           userAgent: deviceData.userAgent,
//           failureReason: 'invalid_credentials',
//         });
//         throw new Error('Invalid credentials');
//       }

//       const passwordReuse = await PasswordHistory.checkPasswordReuse(user.userId, password);
//       if (passwordReuse.isReused) {
//         await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'failed', {
//           userAgent: deviceData.userAgent,
//           failureReason: 'invalid_credentials',
//           metadata: { reason: 'Password reuse detected' },
//         });
//         throw new Error('Password reuse detected');
//       }

//       const device = await Device.registerDevice(user.userId, {
//         deviceType: deviceData.deviceType || 'unknown',
//         deviceName: deviceData.deviceName,
//         os: deviceData.os,
//         browser: deviceData.browser,
//         userAgent: deviceData.userAgent,
//       });

//       const session = await Session.createSession(user.userId, ipAddress, device.deviceId);
//       await PasswordHistory.addPassword(user.userId, password, {
//         changeReason: 'USER_INITIATED',
//         changeLocation: { ipAddress, userAgent: deviceData.userAgent },
//       });

//       await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'success', {
//         userAgent: deviceData.userAgent,
//         deviceId: device.deviceId,
//       });

//       await redisClient.del(`block:${user.userId}`);
//       await redisClient.del(`rate_limit:login:${user.userId}:${ipAddress}`);

//       return {
//         userId: user.userId,
//         sessionId: session.sessionId,
//         accessToken: session.accessToken,
//         refreshToken: session.refreshToken,
//       };
//     } catch (error) {
//       logger.error('Login failed', { error: error.message, email });
//       throw error;
//     }
//   }

//   // Validate OAuth client
//   static async validateOAuthClient(clientId, clientSecret, redirectUri) {
//     try {
//       const client = await OAuthClient.validateClient(clientId, clientSecret, redirectUri);
//       return {
//         clientId: client.clientId,
//         redirectUris: client.redirectUris,
//         grantTypes: client.grantTypes,
//         scopes: client.scopes,
//       };
//     } catch (error) {
//       logger.error('OAuth client validation failed', { error: error.message, clientId });
//       throw error;
//     }
//   }

//   // Refresh access token
//   static async refreshAccessToken(refreshToken, ipAddress, deviceId) {
//     try {
//       const token = await RefreshToken.validateToken(refreshToken);
//       if (!token) throw new Error('Invalid refresh token');

//       const device = await Device.validateDevice(deviceId);
//       if (!device || device.userId !== token.userId) throw new Error('Invalid device');

//       const session = await Session.createSession(token.userId, ipAddress, deviceId);
//       await LoginAttempt.recordAttempt(token.userId, ipAddress, 'login', 'success', {
//         deviceId,
//         metadata: { source: 'refresh_token' },
//       });

//       return {
//         userId: token.userId,
//         sessionId: session.sessionId,
//         accessToken: session.accessToken,
//         refreshToken: session.refreshToken,
//       };
//     } catch (error) {
//       logger.error('Token refresh failed', { error: error.message, deviceId });
//       throw error;
//     }
//   }

//   // Verify MFA token
//   static async verifyMFAToken(userId, token, ipAddress, deviceId) {
//     try {
//       const mfaToken = await MFAToken.verifyToken(userId, token);
//       if (!mfaToken) {
//         await LoginAttempt.recordAttempt(userId, ipAddress, 'two_factor', 'failed', {
//           deviceId,
//           failureReason: 'invalid_2fa',
//         });
//         throw new Error('Invalid MFA token');
//       }

//       await Device.updateOne(
//         { deviceId, userId, isActive: true },
//         { isVerified: true, verifiedAt: new Date(), trustLevel: 'trusted' }
//       );

//       await LoginAttempt.recordAttempt(userId, ipAddress, 'two_factor', 'success', {
//         deviceId,
//         metadata: { mfaMethod: mfaToken.method },
//       });

//       return true;
//     } catch (error) {
//       logger.error('MFA verification failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Logout user
//   static async logout(sessionId, userId, ipAddress) {
//     try {
//       const session = await Session.findOneAndUpdate(
//         { sessionId, userId, isActive: true },
//         { isActive: false, endedAt: new Date() }
//       );
//       if (!session) throw new Error('Session not found');

//       await AuditLog.logAction({
//         userId,
//         action: 'USER_LOGOUT',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { sessionId },
//       });

//       userEmitter.emit('user:logout', {
//         userId,
//         sessionId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Logout failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Change password
//   static async changePassword(userId, oldPassword, newPassword, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId).select('+password');
//       if (!user) throw new Error('User not found');

//       const isValid = await bcrypt.compare(oldPassword, user.password);
//       if (!isValid) {
//         await LoginAttempt.recordAttempt(userId, ipAddress, 'password_reset', 'failed', {
//           deviceId,
//           failureReason: 'invalid_credentials',
//         });
//         throw new Error('Invalid current password');
//       }

//       const passwordReuse = await PasswordHistory.checkPasswordReuse(userId, newPassword);
//       if (passwordReuse.isReused) {
//         await LoginAttempt.recordAttempt(userId, ipAddress, 'password_reset', 'failed', {
//           deviceId,
//           failureReason: 'invalid_credentials',
//           metadata: { reason: 'Password reuse detected' },
//         });
//         throw new Error('Cannot reuse old password');
//       }

//       const hashedPassword = await bcrypt.hash(newPassword, 12);
//       user.password = hashedPassword;
//       await user.save();

//       await PasswordHistory.addPassword(userId, newPassword, {
//         changeReason: 'USER_INITIATED',
//         changeLocation: { ipAddress },
//       });

//       await AuditLog.logAction({
//         userId,
//         action: 'PASSWORD_CHANGE',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId },
//       });

//       userEmitter.emit('password:changed', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('Password change failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get user sessions
//   static async getUserSessions(userId, { limit = 10 } = {}) {
//     try {
//       const sessions = await Session.getUserSessions(userId, { limit });
//       return sessions;
//     } catch (error) {
//       logger.error('Session retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get user devices
//   static async getUserDevices(userId, { limit = 10 } = {}) {
//     try {
//       const devices = await Device.getUserDevices(userId, { limit });
//       return devices;
//     } catch (error) {
//       logger.error('Device retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default AuthService;



/**
 * auth.service.js
 * Professional-level authentication service for auth-service-phase3-kafka
 * Orchestrates authentication workflows using models and Kafka
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import bcrypt from 'bcrypt';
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
  PasswordHistory,
  OAuthClient,
  LoginAttempt,
  Device,
} from '../models/index.js';

class AuthService {
  // Register a new user
  static async register(email, password, profileData = {}, deviceData = {}) {
    try {
      if (!validator.isEmail(email)) throw new Error('Invalid email format');
      if (password.length < 8) throw new Error('Password must be at least 8 characters');

      const existingUser = await User.findOne({ email });
      if (existingUser) throw new Error('Email already registered');

      const hashedPassword = await bcrypt.hash(password, 12);
      const user = new User({ email, password: hashedPassword });
      await user.save();

      const userProfile = new UserProfile({
        userId: user.userId,
        ...profileData,
      });
      await userProfile.save();

      const device = await Device.registerDevice(user.userId, {
        deviceType: deviceData.deviceType || 'unknown',
        deviceName: deviceData.deviceName,
        os: deviceData.os,
        browser: deviceData.browser,
        userAgent: deviceData.userAgent,
      });

      await AuditLog.logAction({
        userId: user.userId,
        action: 'USER_REGISTERED',
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { email, deviceId: device.deviceId },
      });

      userEmitter.emit('user:registered', {
        userId: user.userId,
        email,
        timestamp: new Date(),
      });

      return { userId: user.userId, email };
    } catch (error) {
      logger.error('User registration failed', { error: error.message, email });
      throw error;
    }
  }

  // Login user
  static async login(email, password, ipAddress, deviceData = {}) {
    try {
      const user = await User.findOne({ email }).select('+password');
      if (!user) {
        await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
          userAgent: deviceData.userAgent,
          failureReason: 'invalid_credentials',
        });
        throw new Error('Invalid credentials');
      }

      if (await LoginAttempt.isBlocked(user.userId, ipAddress)) {
        await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'blocked', {
          userAgent: deviceData.userAgent,
          failureReason: 'account_locked',
        });
        throw new Error('Account is locked');
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'failed', {
          userAgent: deviceData.userAgent,
          failureReason: 'invalid_credentials',
        });
        throw new Error('Invalid credentials');
      }

      const passwordReuse = await PasswordHistory.checkPasswordReuse(user.userId, password);
      if (passwordReuse.isReused) {
        await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'failed', {
          userAgent: deviceData.userAgent,
          failureReason: 'invalid_credentials',
          metadata: { reason: 'Password reuse detected' },
        });
        throw new Error('Password reuse detected');
      }

      const device = await Device.registerDevice(user.userId, {
        deviceType: deviceData.deviceType || 'unknown',
        deviceName: deviceData.deviceName,
        os: deviceData.os,
        browser: deviceData.browser,
        userAgent: deviceData.userAgent,
      });

      const session = await Session.createSession(user.userId, ipAddress, device.deviceId);
      await PasswordHistory.addPassword(user.userId, password, {
        changeReason: 'USER_INITIATED',
        changeLocation: { ipAddress, userAgent: deviceData.userAgent },
      });

      await LoginAttempt.recordAttempt(user.userId, ipAddress, 'login', 'success', {
        userAgent: deviceData.userAgent,
        deviceId: device.deviceId,
      });

      // ❌ Redis cache clearing removed

      return {
        userId: user.userId,
        sessionId: session.sessionId,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      };
    } catch (error) {
      logger.error('Login failed', { error: error.message, email });
      throw error;
    }
  }

  // Validate OAuth client
  static async validateOAuthClient(clientId, clientSecret, redirectUri) {
    try {
      const client = await OAuthClient.validateClient(clientId, clientSecret, redirectUri);
      return {
        clientId: client.clientId,
        redirectUris: client.redirectUris,
        grantTypes: client.grantTypes,
        scopes: client.scopes,
      };
    } catch (error) {
      logger.error('OAuth client validation failed', { error: error.message, clientId });
      throw error;
    }
  }

  // Refresh access token
  static async refreshAccessToken(refreshToken, ipAddress, deviceId) {
    try {
      const token = await RefreshToken.validateToken(refreshToken);
      if (!token) throw new Error('Invalid refresh token');

      const device = await Device.validateDevice(deviceId);
      if (!device || device.userId !== token.userId) throw new Error('Invalid device');

      const session = await Session.createSession(token.userId, ipAddress, deviceId);
      await LoginAttempt.recordAttempt(token.userId, ipAddress, 'login', 'success', {
        deviceId,
        metadata: { source: 'refresh_token' },
      });

      return {
        userId: token.userId,
        sessionId: session.sessionId,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      };
    } catch (error) {
      logger.error('Token refresh failed', { error: error.message, deviceId });
      throw error;
    }
  }

  // Verify MFA token
  static async verifyMFAToken(userId, token, ipAddress, deviceId) {
    try {
      const mfaToken = await MFAToken.verifyToken(userId, token);
      if (!mfaToken) {
        await LoginAttempt.recordAttempt(userId, ipAddress, 'two_factor', 'failed', {
          deviceId,
          failureReason: 'invalid_2fa',
        });
        throw new Error('Invalid MFA token');
      }

      await Device.updateOne(
        { deviceId, userId, isActive: true },
        { isVerified: true, verifiedAt: new Date(), trustLevel: 'trusted' }
      );

      await LoginAttempt.recordAttempt(userId, ipAddress, 'two_factor', 'success', {
        deviceId,
        metadata: { mfaMethod: mfaToken.method },
      });

      return true;
    } catch (error) {
      logger.error('MFA verification failed', { error: error.message, userId });
      throw error;
    }
  }

  // Logout user
  static async logout(sessionId, userId, ipAddress) {
    try {
      const session = await Session.findOneAndUpdate(
        { sessionId, userId, isActive: true },
        { isActive: false, endedAt: new Date() }
      );
      if (!session) throw new Error('Session not found');

      await AuditLog.logAction({
        userId,
        action: 'USER_LOGOUT',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { sessionId },
      });

      userEmitter.emit('user:logout', {
        userId,
        sessionId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Logout failed', { error: error.message, userId });
      throw error;
    }
  }

  // Change password
  static async changePassword(userId, oldPassword, newPassword, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId).select('+password');
      if (!user) throw new Error('User not found');

      const isValid = await bcrypt.compare(oldPassword, user.password);
      if (!isValid) {
        await LoginAttempt.recordAttempt(userId, ipAddress, 'password_reset', 'failed', {
          deviceId,
          failureReason: 'invalid_credentials',
        });
        throw new Error('Invalid current password');
      }

      const passwordReuse = await PasswordHistory.checkPasswordReuse(userId, newPassword);
      if (passwordReuse.isReused) {
        await LoginAttempt.recordAttempt(userId, ipAddress, 'password_reset', 'failed', {
          deviceId,
          failureReason: 'invalid_credentials',
          metadata: { reason: 'Password reuse detected' },
        });
        throw new Error('Cannot reuse old password');
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);
      user.password = hashedPassword;
      await user.save();

      await PasswordHistory.addPassword(userId, newPassword, {
        changeReason: 'USER_INITIATED',
        changeLocation: { ipAddress },
      });

      await AuditLog.logAction({
        userId,
        action: 'PASSWORD_CHANGE',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { deviceId },
      });

      userEmitter.emit('password:changed', {
        userId,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('Password change failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get user sessions
  static async getUserSessions(userId, { limit = 10 } = {}) {
    try {
      return await Session.getUserSessions(userId, { limit });
    } catch (error) {
      logger.error('Session retrieval failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get user devices
  static async getUserDevices(userId, { limit = 10 } = {}) {
    try {
      return await Device.getUserDevices(userId, { limit });
    } catch (error) {
      logger.error('Device retrieval failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default AuthService;
