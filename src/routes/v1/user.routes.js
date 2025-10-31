
/**
 * user.routes.js
 * Professional-level user management routes for auth-service-phase3-kafka
 * Handles user profile operations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import UserController from '../../controllers/user.controller.js';
import UserEmitter from '../../events/emitters/user.emitter.js';
import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
import { validateUserUpdate, validateUserDelete } from '../../middleware/validation.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';

const router = express.Router();

/**
 * @route PUT /api/v1/user/profile
 * @desc Update user profile
 * @access Private
 */
router.put('/profile', rateLimitMiddleware(5, 900), validateUserUpdate, async (req, res, next) => {
  try {
    const { userId, profileData, ipAddress } = req.body;
    const result = await UserController.updateProfile(userId, profileData);

    await UserEmitter.emitUserEvent(userId, 'PROFILE_UPDATED', ipAddress, { profileData });
    LoggerUtil.info('User profile updated', { userId });

    res.status(200).json(result);
  } catch (error) {
    LoggerUtil.error('User profile update failed', { userId: req.body.userId, error: error.message });
    next(error);
  }
});

/**
 * @route DELETE /api/v1/user
 * @desc Delete user account
 * @access Private
 */
router.delete('/', rateLimitMiddleware({ maxRequests: 3, windowMs: 3600 * 1000 }), validateUserDelete, async (req, res, next) => {
  try {
    const { userId, ipAddress } = req.body;
    await UserController.deleteUser(userId);

    await UserEmitter.emitUserEvent(userId, 'ACCOUNT_DELETED', ipAddress);
    LoggerUtil.info('User account deleted', { userId });

    res.status(200).json({ message: 'Account deleted' });
  } catch (error) {
    LoggerUtil.error('User account deletion failed', { userId: req.body.userId, error: error.message });
    next(error);
  }
});

export default router;
