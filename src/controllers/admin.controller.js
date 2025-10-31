
/**
 * admin.controller.js
 * Professional-level admin controller for auth-service-phase3-kafka
 * Handles user management and audit log access
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import UserService from '../services/user.service.js';
import ValidatorUtil from '../utils/validator.util.js';
import ResponseUtil from '../utils/response.util.js';
import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import { AuditLog } from '../models/index.js';

class AdminController {
  // Get user list (admin only)
  static async getUserList(req, res) {
    const { userId, role } = req.user; // From auth middleware
    const { page = 1, limit = 10 } = req.query;
    const ipAddress = req.ip;

    try {
      // Check admin role
      if (role !== 'admin') {
        await AuditLog.logAction({
          userId,
          action: 'UNAUTHORIZED_ADMIN_ACCESS',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { endpoint: 'getUserList' },
        });
        return res.status(403).json(ResponseUtil.forbidden('Admin access required'));
      }

      // Validate query
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { page, limit },
        schema.object({
          page: schema.number().integer().min(1).default(1),
          limit: schema.number().integer().min(1).max(100).default(10),
        }),
        userId,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Get user list
      const users = await UserService.getUserList({ page, limit }, ipAddress);

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'USER_LIST_RETRIEVED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { page, limit },
      });

      LoggerUtil.info('User list retrieved by admin', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success(users, 'User list retrieved successfully'));
    } catch (error) {
      LoggerUtil.error('User list retrieval failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Delete user (admin only)
  static async deleteUser(req, res) {
    const { userId, role } = req.user; // From auth middleware
    const { targetUserId } = req.params;
    const ipAddress = req.ip;

    try {
      // Check admin role
      if (role !== 'admin') {
        await AuditLog.logAction({
          userId,
          action: 'UNAUTHORIZED_ADMIN_ACCESS',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { endpoint: 'deleteUser' },
        });
        return res.status(403).json(ResponseUtil.forbidden('Admin access required'));
      }

      // Validate input
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { targetUserId },
        schema.object({
          targetUserId: schema.userId,
        }),
        userId,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Delete user
      await UserService.deleteUser(targetUserId, ipAddress);

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'USER_DELETED_BY_ADMIN',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { targetUserId },
      });

      LoggerUtil.info('User deleted by admin', { userId, targetUserId, ipAddress });

      return res.status(200).json(ResponseUtil.success({}, 'User deleted successfully'));
    } catch (error) {
      LoggerUtil.error('User deletion by admin failed', {
        error: error.message,
        userId,
        targetUserId,
        ipAddress,
      });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }

  // Get audit logs (admin only)
  static async getAuditLogs(req, res) {
    const { userId, role } = req.user; // From auth middleware
    const { page = 1, limit = 10, startDate, endDate } = req.query;
    const ipAddress = req.ip;

    try {
      // Check admin role
      if (role !== 'admin') {
        await AuditLog.logAction({
          userId,
          action: 'UNAUTHORIZED_ADMIN_ACCESS',
          ipAddress,
          status: 'FAILED',
          severity: 'HIGH',
          metadata: { endpoint: 'getAuditLogs' },
        });
        return res.status(403).json(ResponseUtil.forbidden('Admin access required'));
      }

      // Validate query
      const schema = ValidatorUtil.schemas;
      const validation = await ValidatorUtil.validate(
        { page, limit, startDate, endDate },
        schema.object({
          page: schema.number().integer().min(1).default(1),
          limit: schema.number().integer().min(1).max(100).default(10),
          startDate: schema.date().iso().optional(),
          endDate: schema.date().iso().optional(),
        }),
        userId,
        ipAddress
      );
      if (!validation.isValid) {
        return res.status(400).json(ResponseUtil.validationError(validation.errors));
      }

      // Get audit logs
      const logs = await AuditLog.find({
        ...(startDate && { createdAt: { $gte: new Date(startDate) } }),
        ...(endDate && { createdAt: { $lte: new Date(endDate) } }),
      })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();

      await KafkaUtil.sendAuditEvent({
        userId,
        action: 'AUDIT_LOGS_RETRIEVED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { page, limit },
      });

      LoggerUtil.info('Audit logs retrieved by admin', { userId, ipAddress });

      return res.status(200).json(ResponseUtil.success(logs, 'Audit logs retrieved successfully'));
    } catch (error) {
      LoggerUtil.error('Audit logs retrieval failed', { error: error.message, userId, ipAddress });
      return res.status(500).json(ResponseUtil.error('Internal server error'));
    }
  }
}

export default AdminController;
