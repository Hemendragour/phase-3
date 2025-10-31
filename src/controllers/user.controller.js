 
/**
 * user.controller.js
 * Professional-level user controller for auth-service-phase3-kafka
 * Handles user profile management
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import UserService from '../services/user.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import CacheUtil from '../utils/cache.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import rateLimitConfig from '../config/security/rateLimit.config.js';
import { AuditLog } from '../models/index.js';

class UserController {
  // Get user profile
  static async getProfile(req, res) {
    const { userId } = req.user; // From auth middleware
    const ipAddress = req.ip;

    try {
      // Check cache
      const cacheKey = `user_profile:${userId}`;
      const cachedProfile = await CacheUtil.get(cacheKey);
      if (cachedProfile) {
        LoggerUtil.info('User profile retrieved from cache', { userId, ipAddress });
        return res.status(200).json(ResponseUtil.success(cachedProfile, 'Profile retrieved successfully'));
      }

      // Fetch profile
      const profile = await UserService.getUserProfile(userId, ipAddress);
      if (!profile) {
        return res.status(404).json(ResponseUtil.error('User not found', 404));
      }

      // Cache profile
      await CacheUtil.set(cacheKey, profile, constants.CACHE_TTLS.USER);

      LoggerUtil.info('User profile retrieved', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success(profile, 'Profile retrieved successfully'));
    } catch (error) {
      LoggerUtil.error('User profile retrieval failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Update user profile
  static async updateProfile(req, res) {
    const { userId } = req.user; // From auth middleware
    const { firstName, lastName, email } = req.body;
    const ipAddress = req.ip;

    try {
      // Rate limit profile updates
      const rateLimitKey = `${rateLimitConfig.global.redisPrefix}:profile_update:${userId}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.global.windowMs / 1000);
      if (attempts > rateLimitConfig.global.maxRequests) {
        await AuditLog.logAction({
          userId,
          action: 'PROFILE_UPDATE_BLOCKED',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { attempts },
        });
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many profile update requests. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { firstName, lastName, email },
        schema.object({
          firstName: schema.string().max(50).optional(),
          lastName: schema.string().max(50).optional(),
          email: schema.email.optional(),
        }),
        userId,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Update profile
      const updatedProfile = await UserService.updateUserProfile(
        userId,
        { firstName, lastName, email },
        ipAddress
      );

      // Invalidate cache
      await CacheUtil.del(`user_profile:${userId}`);

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'PROFILE_UPDATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { firstName, lastName, email },
      });

      LoggerUtil.info('User profile updated', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success(updatedProfile, 'Profile updated successfully'));
    } catch (error) {
      LoggerUtil.error('User profile update failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Delete user account
  static async deleteAccount(req, res) {
    const { userId } = req.user; // From auth middleware
    const ipAddress = req.ip;

    try {
      // Rate limit account deletion
      const rateLimitKey = `${rateLimitConfig.global.redisPrefix}:account_delete:${userId}`;
      const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.global.windowMs / 1000);
      if (attempts > rateLimitConfig.global.maxRequests) {
        await AuditLog.logAction({
          userId,
          action: 'ACCOUNT_DELETION_BLOCKED',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { attempts },
        });
        return res
          .status(429)
          .json(
            ResponseUtil.error(
              'Too many account deletion requests. Please try again later.',
              429,
              ['Rate limit exceeded']
            )
          );
      }

      // Delete account
      await UserService.deleteUser(userId, ipAddress);

      // Invalidate cache and session
      await CacheUtil.del(`user_profile:${userId}`);
      res.clearCookie('session', {
        httpOnly: true,
        secure: securityConfig.session.secure,
        sameSite: securityConfig.session.sameSite,
      });

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'ACCOUNT_DELETED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { userId },
      });

      LoggerUtil.info('User account deleted', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'Account deleted successfully'));
    } catch (error) {
      LoggerUtil.error('User account deletion failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }
}

export default UserController;
