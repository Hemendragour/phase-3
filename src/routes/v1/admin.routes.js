
/**
 * admin.routes.js
 * Professional-level admin operation routes for auth-service-phase3-kafka
 * Handles admin user management
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import express from 'express';
// import AdminController from '../../controllers/admin.controller.js';
// import AuthMiddleware from '../../middleware/auth.middleware.js';
// import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
// import { validateAdminAction } from '../../middleware/validation.middleware.js';
// import LoggerUtil from '../../utils/logger.util.js';
// import AuditProducer from '../../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// const router = express.Router();

// /**
//  * @route POST /api/v1/admin/user
//  * @desc Create admin user
//  * @access Private (Admin)
//  */

// router.post(
//   '/user',
//   AuthMiddleware.requireAdmin,
//   rateLimitMiddleware({ maxRequests: 2, windowMs: 3600 * 1000 }),
//   validateAdminAction,
//   async (req, res, next) => {
//     try {
//       const { email, role, ipAddress } = req.body;
//       const result = await AdminController.createAdminUser(email, role);

//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: result.userId,
//         action: 'ADMIN_USER_CREATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         timestamp: new Date().toISOString(),
//         metadata: { role },
//       });

//       LoggerUtil.info('Admin user created', { userId: result.userId });
//       res.status(201).json(result);
//     } catch (error) {
//       LoggerUtil.error('Admin user creation failed', { email: req.body.email, error: error.message });
//       next(error);
//     } finally {
//       await AuditProducer.disconnect().catch((err) =>
//         LoggerUtil.error('Producer disconnect failed', { error: err.message })
//       );
//     }
//   }
// );


// /**
//  * @route DELETE /api/v1/admin/user/:userId
//  * @desc Delete admin user
//  * @access Private (Admin)
//  */
// router.delete('/user/:userId', AuthMiddleware.requireAdmin, rateLimitMiddleware({ maxRequests: 2, windowMs: 3600 * 1000 }), validateAdminAction, async (req, res, next) => {
//   try {
//     const { userId } = req.params;
//     const { ipAddress } = req.body;
//     await AdminController.deleteAdminUser(userId);

//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId,
//       action: 'ADMIN_USER_DELETED',
//       ipAddress,
//       status: 'SUCCESS',
//       severity: 'HIGH',
//       timestamp: new Date().toISOString(),
//     });

//     LoggerUtil.info('Admin user deleted', { userId });
//     res.status(200).json({ message: 'Admin user deleted' });
//   } catch (error) {
//     LoggerUtil.error('Admin user deletion failed', { userId: req.params.userId, error: error.message });
//     next(error);
//   } finally {
//     await AuditProducer.disconnect().catch((err) =>
//       LoggerUtil.error('Producer disconnect failed', { error: err.message })
//     );
//   }
// });

// export default router;


import express from 'express';
import AdminController from '../../controllers/admin.controller.js';
import AuthMiddleware from '../../middleware/auth.middleware.js';
import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
import { validateAdminAction } from '../../middleware/validation.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const router = express.Router();

// Debug log to check if middleware exists
console.log('AuthMiddleware:', AuthMiddleware);
console.log('AuthMiddleware.requireAdmin:', AuthMiddleware.requireAdmin);

/**
 * @route POST /api/v1/admin/user
 * @desc Create admin user
 * @access Private (Admin)
 */
router.post(
  '/user',
  AuthMiddleware.requireAdmin || AuthMiddleware.authenticate, // Fallback if requireAdmin doesn't exist
  rateLimitMiddleware({ maxRequests: 2, windowMs: 3600 * 1000 }),
  validateAdminAction,
  async (req, res, next) => {
    try {
      const { email, role, ipAddress } = req.body;
      const result = await AdminController.createAdminUser(email, role);

      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: result.userId,
        action: 'ADMIN_USER_CREATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        timestamp: new Date().toISOString(),
        metadata: { role },
      });

      LoggerUtil.info('Admin user created', { userId: result.userId });
      res.status(201).json(result);
    } catch (error) {
      LoggerUtil.error('Admin user creation failed', { email: req.body.email, error: error.message });
      next(error);
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
);

/**
 * @route DELETE /api/v1/admin/user/:userId
 * @desc Delete admin user
 * @access Private (Admin)
 */
router.delete(
  '/user/:userId',
  AuthMiddleware.requireAdmin || AuthMiddleware.authenticate, // Fallback if requireAdmin doesn't exist
  rateLimitMiddleware({ maxRequests: 2, windowMs: 3600 * 1000 }),
  validateAdminAction,
  async (req, res, next) => {
    try {
      const { userId } = req.params;
      const { ipAddress } = req.body;
      await AdminController.deleteAdminUser(userId);

      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId,
        action: 'ADMIN_USER_DELETED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        timestamp: new Date().toISOString(),
      });

      LoggerUtil.info('Admin user deleted', { userId });
      res.status(200).json({ message: 'Admin user deleted' });
    } catch (error) {
      LoggerUtil.error('Admin user deletion failed', { userId: req.params.userId, error: error.message });
      next(error);
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
);

export default router;
