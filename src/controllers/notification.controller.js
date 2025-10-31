 
// /**
//  * notification.controller.js
//  * Professional-level notification controller for auth-service-phase3-kafka
//  * Handles sending notifications, tracking clicks, and analytics
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import NotificationService from '../services/notification.service.js';
// import ValidatorUtil from '../utils/validator.util.js';
// import ResponseUtil from '../utils/response.util.js';
// import CacheUtil from '../utils/cache.util.js';
// import LoggerUtil from '../utils/logger.util.js';
// import KafkaUtil from '../utils/kafka.util.js';
// import rateLimitConfig from '../config/security/rateLimit.config.js';
// import securityConfig from '../config/security/security.config.js';
// import { AuditLog } from '../models/index.js';

// class NotificationController {
//   // Send notification
//   static async sendNotification(req, res) {
//     const { userId, type, title, body, channels, priority, scheduledAt } = req.body;
//     const ipAddress = req.ip;
//     const requesterId = req.user.userId; // From auth middleware

//     try {
//       // Rate limit notification sending
//       const rateLimitKey = `${rateLimitConfig.notification.redisPrefix}:${userId}`;
//       const attempts = await CacheUtil.incr(rateLimitKey, rateLimitConfig.notification.windowMs / 1000);
//       if (attempts > rateLimitConfig.notification.maxRequests) {
//         await AuditLog.logAction({
//           userId: requesterId,
//           action: 'NOTIFICATION_SEND_BLOCKED',
//           ipAddress,
//           status: 'FAILED',
//           severity: 'HIGH',
//           metadata: { userId, attempts },
//         });
//         return res
//           .status(429)
//           .json(
//             ResponseUtil.error(
//               'Too many notification requests. Please try again later.',
//               429,
//               ['Rate limit exceeded']
//             )
//           );
//       }

//       // Validate input
//       const validation = await ValidatorUtil.validateNotification(
//         { userId, type, title, body, channels, priority, scheduledAt },
//         requesterId,
//         ipAddress
//       );
//       if (!validation.isValid) {
//         return res.status(400).json(ResponseUtil.validationError(validation.errors));
//       }

//       // Send notification
//       const result = await NotificationService.sendNotification(
//         {
//           userId,
//           type,
//           title,
//           body,
//           channels,
//           priority,
//           scheduledAt,
//         },
//         ipAddress
//       );

//       await KafkaUtil.sendNotificationEvent({
//         notificationId: result.notificationId,
//         userId,
//         status: result.status,
//         channels,
//         timestamp: new Date().toISOString(),
//       });

//       LoggerUtil.info('Notification sent successfully', {
//         notificationId: result.notificationId,
//         userId,
//         ipAddress,
//       });

//       return res.status(200).json(ResponseUtil.success(result, 'Notification sent successfully'));
//     } catch (error) {
//       LoggerUtil.error('Notification send failed', { error: error.message, userId, ipAddress });
//       return res.status(500).json(ResponseUtil.error('Internal server error'));
//     }
//   }

//   // Track notification click
//   static async trackClick(req, res) {
//     const { notificationId } = req.params;
//     const { userId } = req.user; // From auth middleware
//     const ipAddress = req.ip;

//     try {
//       // Validate input
//       if (!notificationId) {
//         return res.status(400).json(ResponseUtil.error('Notification ID required', 400));
//       }

//       // Track click
//       const result = await NotificationService.trackNotificationClick(notificationId, userId, ipAddress);

//       await KafkaUtil.sendNotificationEvent({
//         notificationId,
//         userId,
//         action: 'CLICKED',
//         timestamp: new Date().toISOString(),
//       });

//       LoggerUtil.info('Notification click tracked', { notificationId, userId, ipAddress });

//       return res.status(200).json(ResponseUtil.success(result, 'Click tracked successfully'));
//     } catch (error) {
//       LoggerUtil.error('Notification click tracking failed', {
//         error: error.message,
//         notificationId,
//         userId,
//         ipAddress,
//       });
//       return res.status(500).json(ResponseUtil.error('Internal server error'));
//     }
//   }

//   // Get notification analytics
//   static async getAnalytics(req, res) {
//     const { userId } = req.user; // From auth middleware
//     const { startDate, endDate, channel } = req.query;
//     const ipAddress = req.ip;

//     try {
//       // Validate input
//       const schema = ValidatorUtil.schemas;
//       const validation = await ValidatorUtil.validate(
//         {
//           startDate: startDate ? new Date(startDate) : undefined,
//           endDate: endDate ? new Date(endDate) : undefined,
//           channel: channel || undefined,
//         },
//         schema.object({
//           startDate: schema.date().iso().optional(),
//           endDate: schema.date().iso().optional(),
//           channel: schema.string().valid(...constants.NOTIFICATION_CHANNELS).optional(),
//         }),
//         userId,
//         ipAddress
//       );
//       if (!validation.isValid) {
//         return res.status(400).json(ResponseUtil.validationError(validation.errors));
//       }

//       // Get analytics
//       const analytics = await NotificationService.getNotificationAnalytics(userId, {
//         startDate,
//         endDate,
//         channel,
//       });

//       LoggerUtil.info('Notification analytics retrieved', { userId, ipAddress });

//       return res.status(200).json(ResponseUtil.success(analytics, 'Analytics retrieved successfully'));
//     } catch (error) {
//       LoggerUtil.error('Notification analytics retrieval failed', {
//         error: error.message,
//         userId,
//         ipAddress,
//       });
//       return res.status(500).json(ResponseUtil.error('Internal server error'));
//     }
//   }
// }

// export default NotificationController;
 
