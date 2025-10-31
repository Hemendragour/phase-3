 
/**
 * auth.controller.js
 * Professional-level authentication controller for auth-service-phase3-kafka
 * Handles login, logout, token refresh, and registration
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import AuthService from '../services/auth.service.js';
import UserService from '../services/user.service.js';
import TokenService from '../services/token.service.js';
// import NotificationService from '../services/notification.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import CacheUtil from '../utils/cache.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import securityConfig from '../config/security/security.config.js';
import constants from '../utils/constants.util.js';
import { AuditLog } from '../models/index.js';

class AuthController {
  // Login user
  static async login(req, res) {
    const { email, password, deviceId } = req.body;
    const ipAddress = req.ip;

    try {
      // Rate limit login attempts
      const rateLimitKey = `${rateLimitConfig.login.redisPrefix}:${email}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.login.windowMs / 1000);
      if (attempts > rateLimitConfig.login.maxAttempts) {
        await AuditLog.logAction({
          userId: null,
          action: 'LOGIN_ATTEMPT_BLOCKED',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { email, attempts },
        });
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many login attempts. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Validate input
      const validation = await ValidatorUtil.validateLogin({ email, password, deviceId }, ipAddress);
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Authenticate user
      const authResult = await AuthService.authenticateUser(email, password, deviceId, ipAddress);
      if (!authResult.success) {
        await AuditLog.logAction({
          userId: null,
          action: 'LOGIN_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { email, error: authResult.error },
        });
        return res.status(401).json(ResponseUtil.unauthorized(authResult.error));
      }

      // Set session cookie
      res.cookie('session', authResult.sessionId, {
        httpOnly: true,
        secure: securityConfig.session.secure,
        sameSite: securityConfig.session.sameSite,
        maxAge: securityConfig.session.maxAge,
      });

      // Send welcome notification
      // await NotificationService.sendNotification(
      //   {
      //     userId: authResult.userId,
      //     type: 'success',
      //     title: 'Welcome Back',
      //     body: `You have successfully logged in from ${req.get('User-Agent')}.`,
      //     channels: ['email', 'web'],
      //     priority: 'normal',
      //   },
      //   ipAddress
      // );

      await KafkaUtil.sendAuditEvent({
        userId: authResult.userId,
        action: 'LOGIN_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { email, deviceId },
      });

      LoggerUtil.info('User logged in successfully', { userId: authResult.userId, ipAddress });

      return res.status(200).json(
        ResponseUtil.success({
          accessToken: authResult.accessToken,
          refreshToken: authResult.refreshToken,
          userId: authResult.userId,
        })
      );
    } catch (error) {
      LoggerUtil.error('Login failed', { error: error.message, email, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Logout user
  static async logout(req, res) {
    const { userId } = req.user; // From middleware
    const sessionId = req.cookies.session;
    const ipAddress = req.ip;

    try {
      // Validate session
      if (!sessionId) {
        return res.status(400).json(ResponseUtil.error('Session ID required', 400));
      }

      // Invalidate session
      await AuthService.logoutUser(userId, sessionId, ipAddress);

      // Clear session cookie
      res.clearCookie('session', {
        httpOnly: true,
        secure: securityConfig.session.secure,
        sameSite: securityConfig.session.sameSite,
      });

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'LOGOUT_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { sessionId },
      });

      LoggerUtil.info('User logged out successfully', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'Logged out successfully'));
    } catch (error) {
      LoggerUtil.error('Logout failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Refresh access token
  static async refreshToken(req, res) {
    const { refreshToken } = req.body;
    const ipAddress = req.ip;

    try {
      // Validate input
      if (!refreshToken) {
        return res.status(400).json(ResponseUtil.error('Refresh token required', 400));
      }

      // Rate limit token refresh
      const rateLimitKey = `${rateLimitConfig.global.redisPrefix}:refresh:${req.ip}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.global.windowMs / 1000);
      if (attempts > rateLimitConfig.global.maxRequests) {
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many token refresh attempts. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Refresh token
      const tokenResult = await TokenService.refreshAccessToken(refreshToken, ipAddress);
      if (!tokenResult.success) {
        await AuditLog.logAction({
          userId: null,
          action: 'TOKEN_REFRESH_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { error: tokenResult.error },
        });
        return res.status(401).json(ResponseUtil.unauthorized(tokenResult.error));
      }

      await KafkaUtil.sendAuditEvent({
        userId: tokenResult.userId,
        action: 'TOKEN_REFRESH_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { userId: tokenResult.userId },
      });

      LoggerUtil.info('Token refreshed successfully', { userId: tokenResult.userId, ipAddress });

      return res.status(200).json(
        ResponseUtil.success({
          accessToken: tokenResult.accessToken,
          refreshToken: tokenResult.refreshToken,
        })
      );
    } catch (error) {
      LoggerUtil.error('Token refresh failed', { error: error.message, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Register user
  static async register(req, res) {
    const { email, password, firstName, lastName } = req.body;
    const ipAddress = req.ip;

    try {
      // Rate limit registration
      const rateLimitKey = `${rateLimitConfig.global.redisPrefix}:register:${email}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.global.windowMs / 1000);
      if (attempts > rateLimitConfig.global.maxRequests) {
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many registration attempts. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Validate input
      const validation = await ValidatorUtil.validateUserRegistration(
        { email, password, firstName, lastName },
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Register user
      const userResult = await UserService.createUser(
        { email, password, firstName, lastName },
        ipAddress
      );
      if (!userResult.success) {
        await AuditLog.logAction({
          userId: null,
          action: 'REGISTRATION_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { email, error: userResult.error },
        });
        return res.status(400).json(ResponseUtil.error(userResult.error, 400));
      }

      // Generate tokens
      const tokenResult = await TokenService.generateTokens(userResult.userId, ipAddress);
      if (!tokenResult.success) {
        return res.status(500).json(ResponseUtil.error('Failed to generate tokens'));
      }

      // Set session cookie
      res.cookie('session', tokenResult.sessionId, {
        httpOnly: true,
        secure: securityConfig.session.secure,
        sameSite: securityConfig.session.sameSite,
        maxAge: securityConfig.session.maxAge,
      });

      // Send welcome notification
      await NotificationService.sendNotification(
        {
          userId: userResult.userId,
          type: 'success',
          title: 'Welcome to xAI',
          body: `Your account has been created successfully.`,
          channels: ['email', 'web'],
          priority: 'normal',
        },
        ipAddress
      );

      await KafkaUtil.sendAuditEvent({
        userId: userResult.userId,
        action: 'REGISTRATION_SUCCESS',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { email },
      });

      LoggerUtil.info('User registered successfully', { userId: userResult.userId, ipAddress });

      return res.status(201).json(
        ResponseUtil.success({
          accessToken: tokenResult.accessToken,
          refreshToken: tokenResult.refreshToken,
          userId: userResult.userId,
        }, 'User registered successfully', 201)
      );
    } catch (error) {
      LoggerUtil.error('Registration failed', { error: error.message, email, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }
}

export default AuthController;
 
