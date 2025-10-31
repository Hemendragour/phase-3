
// /**
//  * auth.middleware.js
//  * Professional-level authentication middleware for auth-service-phase3-kafka
//  * Validates JWT tokens and sessions
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import jwt from 'jsonwebtoken';
// import TokenService from '../services/token.service.js';
// import LoggerUtil from '../utils/logger.util.js';
// import ResponseUtil from '../utils/response.util.js';
// import jwtConfig from '../config/auth/jwt.config.js';
// import { AuditLog } from '../models/index.js';

// const authMiddleware = async (req, res, next) => {
//   const ipAddress = req.ip;
//   const authHeader = req.headers.authorization;
//   const sessionId = req.cookies.session;

//   try {
//     // Check for JWT in Authorization header
//     if (!authHeader || !authHeader.startsWith('Bearer ')) {
//       await AuditLog.logAction({
//         userId: null,
//         action: 'AUTH_TOKEN_MISSING',
//         ipAddress,
//         status: 'FAILED',
//         severity: 'MEDIUM',
//         metadata: { path: req.path },
//       });
//       return res.status(401).json(ResponseUtil.unauthorized('Authorization token required'));
//     }

//     const token = authHeader.split(' ')[1];

//     // Verify JWT
//     const decoded = jwt.verify(token, jwtConfig.secretKey, {
//       algorithms: [jwtConfig.algorithm],
//       issuer: jwtConfig.issuer,
//       audience: jwtConfig.audience,
//     });

//     // Validate session
//     if (!sessionId) {
//       await AuditLog.logAction({
//         userId: decoded.userId,
//         action: 'AUTH_SESSION_MISSING',
//         ipAddress,
//         status: 'FAILED',
//         severity: 'MEDIUM',
//         metadata: { userId: decoded.userId },
//       });
//       return res.status(401).json(ResponseUtil.unauthorized('Session ID required'));
//     }

//     // Verify token and session with TokenService
//     const tokenResult = await TokenService.verifyToken(decoded.userId, token, sessionId, ipAddress);
//     if (!tokenResult.success) {
//       await AuditLog.logAction({
//         userId: decoded.userId,
//         action: 'AUTH_TOKEN_INVALID',
//         ipAddress,
//         status: 'FAILED',
//         severity: 'HIGH',
//         metadata: { userId: decoded.userId, error: tokenResult.error },
//       });
//       return res.status(401).json(ResponseUtil.unauthorized(tokenResult.error));
//     }

//     // Attach user info to request
//     req.user = { userId: decoded.userId, role: decoded.role || 'user' };
//     LoggerUtil.info('Authentication successful', { userId: decoded.userId, ipAddress });

//     next();
//   } catch (error) {
//     LoggerUtil.error('Authentication failed', { error: error.message, ipAddress });
//     await AuditLog.logAction({
//       userId: null,
//       action: 'AUTH_ERROR',
//       ipAddress,
//       status: 'FAILED',
//       severity: 'HIGH',
//       metadata: { error: error.message },
//     });
//     return res.status(401).json(ResponseUtil.unauthorized('Invalid token'));
//   }
// };

// export default authMiddleware;



/**
 * auth.middleware.js
 * Professional-level authentication middleware for auth-service-phase3-kafka
 * Validates JWT tokens and sessions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import jwt from 'jsonwebtoken';
import TokenService from '../services/token.service.js';
import LoggerUtil from '../utils/logger.util.js';
import ResponseUtil from '../utils/response.util.js';
import jwtConfig from '../config/auth/jwt.config.js';
import { AuditLog } from '../models/index.js';

class AuthMiddleware {
  // Basic authentication for any authenticated user
  static async authenticate(req, res, next) {
    const ipAddress = req.ip;
    const authHeader = req.headers.authorization;
    const sessionId = req.cookies.session;

    try {
      // Check for JWT in Authorization header
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        await AuditLog.logAction({
          userId: null,
          action: 'AUTH_TOKEN_MISSING',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { path: req.path },
        });
        return res.status(401).json(ResponseUtil.unauthorized('Authorization token required'));
      }

      const token = authHeader.split(' ')[1];

      // Verify JWT
      const decoded = jwt.verify(token, jwtConfig.secretKey, {
        algorithms: [jwtConfig.algorithm],
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
      });

      // Validate session
      if (!sessionId) {
        await AuditLog.logAction({
          userId: decoded.userId,
          action: 'AUTH_SESSION_MISSING',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { userId: decoded.userId },
        });
        return res.status(401).json(ResponseUtil.unauthorized('Session ID required'));
      }

      // Verify token and session with TokenService
      const tokenResult = await TokenService.verifyToken(decoded.userId, token, sessionId, ipAddress);
      if (!tokenResult.success) {
        await AuditLog.logAction({
          userId: decoded.userId,
          action: 'AUTH_TOKEN_INVALID',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { userId: decoded.userId, error: tokenResult.error },
        });
        return res.status(401).json(ResponseUtil.unauthorized(tokenResult.error));
      }

      // Attach user info to request
      req.user = { userId: decoded.userId, role: decoded.role || 'user' };
      LoggerUtil.info('Authentication successful', { userId: decoded.userId, ipAddress });

      next();
    } catch (error) {
      LoggerUtil.error('Authentication failed', { error: error.message, ipAddress });
      await AuditLog.logAction({
        userId: null,
        action: 'AUTH_ERROR',
        ipAddress,
        status: 'FAILED',
        severity: 'HIGH',
        metadata: { error: error.message },
      });
      return res.status(401).json(ResponseUtil.unauthorized('Invalid token'));
    }
  }

  // Admin-only authentication
  static async requireAdmin(req, res, next) {
    const ipAddress = req.ip;
    const authHeader = req.headers.authorization;
    const sessionId = req.cookies.session;

    try {
      // Check for JWT in Authorization header
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        await AuditLog.logAction({
          userId: null,
          action: 'AUTH_TOKEN_MISSING',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { path: req.path },
        });
        return res.status(401).json(ResponseUtil.unauthorized('Authorization token required'));
      }

      const token = authHeader.split(' ')[1];

      // Verify JWT
      const decoded = jwt.verify(token, jwtConfig.secretKey, {
        algorithms: [jwtConfig.algorithm],
        issuer: jwtConfig.issuer,
        audience: jwtConfig.audience,
      });

      // Check if user has admin role
      if (decoded.role !== 'admin') {
        await AuditLog.logAction({
          userId: decoded.userId,
          action: 'AUTH_ADMIN_ACCESS_DENIED',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { userId: decoded.userId, role: decoded.role },
        });
        return res.status(403).json(ResponseUtil.forbidden('Admin access required'));
      }

      // Validate session
      if (!sessionId) {
        await AuditLog.logAction({
          userId: decoded.userId,
          action: 'AUTH_SESSION_MISSING',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { userId: decoded.userId },
        });
        return res.status(401).json(ResponseUtil.unauthorized('Session ID required'));
      }

      // Verify token and session with TokenService
      const tokenResult = await TokenService.verifyToken(decoded.userId, token, sessionId, ipAddress);
      if (!tokenResult.success) {
        await AuditLog.logAction({
          userId: decoded.userId,
          action: 'AUTH_TOKEN_INVALID',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { userId: decoded.userId, error: tokenResult.error },
        });
        return res.status(401).json(ResponseUtil.unauthorized(tokenResult.error));
      }

      // Attach user info to request
      req.user = { userId: decoded.userId, role: decoded.role };
      LoggerUtil.info('Admin authentication successful', { userId: decoded.userId, ipAddress });

      next();
    } catch (error) {
      LoggerUtil.error('Admin authentication failed', { error: error.message, ipAddress });
      await AuditLog.logAction({
        userId: null,
        action: 'AUTH_ADMIN_ERROR',
        ipAddress,
        status: 'FAILED',
        severity: 'HIGH',
        metadata: { error: error.message },
      });
      return res.status(401).json(ResponseUtil.unauthorized('Invalid token'));
    }
  }
}

// For backward compatibility, also export the authenticate method as default
export default AuthMiddleware;

