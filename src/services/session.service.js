
/**
 * session.service.js
 * Professional-level session management service for auth-service-phase3-kafka
 * Handles user session creation, validation, and revocation
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { Session, Device, AuditLog, LoginAttempt } from '../models/index.js';
// import sessionConfig from '../config/security/session.config.js';
// import TokenService from './token.service.js';

// class SessionService {
//   // Create a new session
//   static async createSession(userId, ipAddress, deviceId) {
//     try {
//       const device = await Device.validateDevice(deviceId);
//       if (!device || device.userId !== userId) throw new Error('Invalid device');

//       // Enforce session limit (max 10 per user)
//       const activeSessions = await Session.countDocuments({ userId, isActive: true });
//       if (activeSessions >= sessionConfig.maxSessions) {
//         const oldestSession = await Session.findOne({ userId, isActive: true }).sort({ createdAt: 1 });
//         if (oldestSession) await oldestSession.revoke('session_limit_exceeded');
//       }

//       const { accessToken, refreshToken, sessionId } = await TokenService.createTokenPair(
//         userId,
//         deviceId,
//         ipAddress
//       );

//       const session = new Session({
//         userId,
//         deviceId,
//         sessionId,
//         ipAddress,
//         userAgent: device.userAgent,
//       });
//       await session.save();

//       // await redisClient.setex(`session:${sessionId}`, sessionConfig.sessionExpiry, JSON.stringify(session));

//       await AuditLog.logAction({
//         userId,
//         action: 'SESSION_CREATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { deviceId, sessionId },
//       });

//       userEmitter.emit('session:created', {
//         userId,
//         sessionId,
//         deviceId,
//         timestamp: new Date(),
//       });

//       return { sessionId, accessToken, refreshToken };
//     } catch (error) {
//       logger.error('Session creation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Validate session
//   static async validateSession(sessionId, ipAddress) {
//     try {
//       const cacheKey = `session:${sessionId}`;
//       // const cached = await redisClient.get(cacheKey);
//       if (cached) {
//         const session = JSON.parse(cached);
//         if (!session.isActive) throw new Error('Session is revoked');
//         return session;
//       }

//       const session = await Session.findOne({ sessionId, isActive: true });
//       if (!session) {
//         await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
//           failureReason: 'invalid_session',
//         });
//         throw new Error('Session not found or revoked');
//       }

//       session.lastAccessedAt = new Date();
//       await session.save();

//       // await redisClient.setex(cacheKey, sessionConfig.sessionExpiry, JSON.stringify(session));

//       return {
//         userId: session.userId,
//         deviceId: session.deviceId,
//         sessionId: session.sessionId,
//         createdAt: session.createdAt,
//       };
//     } catch (error) {
//       logger.error('Session validation failed', { error: error.message, sessionId });
//       throw error;
//     }
//   }

//   // Revoke session
//   static async revokeSession(userId, sessionId, ipAddress, deviceId) {
//     try {
//       const session = await Session.findOne({ sessionId, userId, isActive: true });
//       if (!session) throw new Error('Session not found or already revoked');

//       await session.revoke('user_request');

//       await redisClient.del(`session:${sessionId}`);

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
//       logger.error('Session revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Revoke all sessions
//   static async revokeAllSessions(userId, ipAddress, deviceId) {
//     try {
//       const sessions = await Session.find({ userId, isActive: true });
//       for (const session of sessions) {
//         await session.revoke('user_request');
//         // await redisClient.del(`session:${session.sessionId}`);
//       }

//       await AuditLog.logAction({
//         userId,
//         action: 'ALL_SESSIONS_REVOKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { sessionCount: sessions.length, deviceId },
//       });

//       userEmitter.emit('sessions:revoked', {
//         userId,
//         sessionCount: sessions.length,
//         timestamp: new Date(),
//       });

//       return { success: true, revokedCount: sessions.length };
//     } catch (error) {
//       logger.error('All sessions revocation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get user sessions
//   static async getUserSessions(userId, { limit = 10 } = {}) {
//     try {
//       const sessions = await Session.find({ userId, isActive: true })
//         .sort({ lastAccessedAt: -1 })
//         .limit(limit)
//         .lean();

//       return sessions.map((session) => ({
//         sessionId: session.sessionId,
//         deviceId: session.deviceId,
//         ipAddress: session.ipAddress,
//         userAgent: session.userAgent,
//         createdAt: session.createdAt,
//         lastAccessedAt: session.lastAccessedAt,
//       }));
//     } catch (error) {
//       logger.error('Sessions retrieval failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default SessionService;




import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { Session, Device, AuditLog, LoginAttempt } from '../models/index.js';
import sessionConfig from '../config/security/session.config.js';
import TokenService from './token.service.js';

class SessionService {
  // Create a new session
  static async createSession(userId, ipAddress, deviceId) {
    try {
      const device = await Device.validateDevice(deviceId);
      if (!device || device.userId !== userId) throw new Error('Invalid device');

      // Enforce session limit (max 10 per user)
      const activeSessions = await Session.countDocuments({ userId, isActive: true });
      if (activeSessions >= sessionConfig.maxSessions) {
        const oldestSession = await Session.findOne({ userId, isActive: true }).sort({ createdAt: 1 });
        if (oldestSession) await oldestSession.revoke('session_limit_exceeded');
      }

      const { accessToken, refreshToken, sessionId } = await TokenService.createTokenPair(
        userId,
        deviceId,
        ipAddress
      );

      const session = new Session({
        userId,
        deviceId,
        sessionId,
        ipAddress,
        userAgent: device.userAgent,
      });
      await session.save();

      await AuditLog.logAction({
        userId,
        action: 'SESSION_CREATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { deviceId, sessionId },
      });

      userEmitter.emit('session:created', {
        userId,
        sessionId,
        deviceId,
        timestamp: new Date(),
      });

      return { sessionId, accessToken, refreshToken };
    } catch (error) {
      logger.error('Session creation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Validate session
  static async validateSession(sessionId, ipAddress) {
    try {
      const session = await Session.findOne({ sessionId, isActive: true });
      if (!session) {
        await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
          failureReason: 'invalid_session',
        });
        throw new Error('Session not found or revoked');
      }

      session.lastAccessedAt = new Date();
      await session.save();

      return {
        userId: session.userId,
        deviceId: session.deviceId,
        sessionId: session.sessionId,
        createdAt: session.createdAt,
      };
    } catch (error) {
      logger.error('Session validation failed', { error: error.message, sessionId });
      throw error;
    }
  }

  // Revoke session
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
      logger.error('Session revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Revoke all sessions
  static async revokeAllSessions(userId, ipAddress, deviceId) {
    try {
      const sessions = await Session.find({ userId, isActive: true });
      for (const session of sessions) {
        await session.revoke('user_request');
      }

      await AuditLog.logAction({
        userId,
        action: 'ALL_SESSIONS_REVOKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { sessionCount: sessions.length, deviceId },
      });

      userEmitter.emit('sessions:revoked', {
        userId,
        sessionCount: sessions.length,
        timestamp: new Date(),
      });

      return { success: true, revokedCount: sessions.length };
    } catch (error) {
      logger.error('All sessions revocation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get user sessions
  static async getUserSessions(userId, { limit = 10 } = {}) {
    try {
      const sessions = await Session.find({ userId, isActive: true })
        .sort({ lastAccessedAt: -1 })
        .limit(limit)
        .lean();

      return sessions.map((session) => ({
        sessionId: session.sessionId,
        deviceId: session.deviceId,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        createdAt: session.createdAt,
        lastAccessedAt: session.lastAccessedAt,
      }));
    } catch (error) {
      logger.error('Sessions retrieval failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default SessionService;
