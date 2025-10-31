
// /**
//  * analytics.routes.js
//  * Professional-level analytics routes for auth-service-phase3-kafka
//  * Provides access to usage analytics
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import express from 'express';
// import AnalyticsController from '../../controllers/analytics.controller.js';
// import AuthMiddleware from '../../middleware/auth.middleware.js';
// import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
// import { validateAnalyticsQuery } from '../../middleware/validation.middleware.js';
// import LoggerUtil from '../../utils/logger.util.js';

// const router = express.Router();

// /**
//  * @route GET /api/v1/analytics/user/:userId
//  * @desc Get user analytics
//  * @access Private (Admin)
//  */
// router.get('/user/:userId', AuthMiddleware.requireAdmin, rateLimitMiddleware.limit(10, 300), validateAnalyticsQuery, async (req, res, next) => {
//   try {
//     const { userId } = req.params;
//     const { startDate, endDate } = req.query;
//     const analytics = await AnalyticsController.getUserAnalytics(userId, startDate, endDate);

//     LoggerUtil.info('User analytics retrieved', { userId });
//     res.status(200).json(analytics);
//   } catch (error) {
//     LoggerUtil.error('User analytics retrieval failed', { userId: req.params.userId, error: error.message });
//     next(error);
//   }
// });

// /**
//  * @route GET /api/v1/analytics/system
//  * @desc Get system-wide analytics
//  * @access Private (Admin)
//  */
// router.get('/system', AuthMiddleware.requireAdmin, rateLimitMiddleware.limit(5, 600), validateAnalyticsQuery, async (req, res, next) => {
//   try {
//     const { startDate, endDate } = req.query;
//     const analytics = await AnalyticsController.getSystemAnalytics(startDate, endDate);

//     LoggerUtil.info('System analytics retrieved');
//     res.status(200).json(analytics);
//   } catch (error) {
//     LoggerUtil.error('System analytics retrieval failed', { error: error.message });
//     next(error);
//   }
// });

// export default router;



// src/routes/v1/analytics.routes.js
import express from 'express';
import AnalyticsController from '../../controllers/analytics.controller.js';
import AuthMiddleware from '../../middleware/auth.middleware.js';
import rateLimitMiddleware from '../../middleware/rateLimit.middleware.js';
import { validateAnalyticsQuery } from '../../middleware/validation.middleware.js';
import LoggerUtil from '../../utils/logger.util.js';

const router = express.Router();

/**
 * @route GET /api/v1/analytics/user/:userId
 * @desc Get user analytics
 * @access Private (Admin)
 */
router.get('/user/:userId',
  AuthMiddleware.requireAdmin,
  rateLimitMiddleware({ maxRequests: 10, windowMs: 300 * 1000 }),
  validateAnalyticsQuery,
  async (req, res, next) => {
    try {
      const { userId } = req.params;
      const { startDate, endDate } = req.query;

      const analytics = await AnalyticsController.getUserAnalytics(userId, startDate, endDate);

      LoggerUtil.info('User analytics retrieved', { userId });
      res.status(200).json(analytics);
    } catch (error) {
      LoggerUtil.error('User analytics retrieval failed', {
        userId: req.params.userId,
        error: error.message
      });
      next(error);
    }
  }
);

/**
 * @route GET /api/v1/analytics/system
 * @desc Get system-wide analytics
 * @access Private (Admin)
 */
router.get('/system',
  AuthMiddleware.requireAdmin,
  rateLimitMiddleware({ maxRequests: 5, windowMs: 600 * 1000 }),
  validateAnalyticsQuery,
  async (req, res, next) => {
    try {
      const { startDate, endDate } = req.query;

      const analytics = await AnalyticsController.getSystemAnalytics(startDate, endDate);

      LoggerUtil.info('System analytics retrieved');
      res.status(200).json(analytics);
    } catch (error) {
      LoggerUtil.error('System analytics retrieval failed', {
        error: error.message
      });
      next(error);
    }
  }
);

export default router;
