
// /**
//  * notification.service.js
//  * Professional-level notification service for auth-service-phase3-kafka
//  * Manages push, email, and SMS notifications with scheduling and analytics
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// // import { initializeApp } from 'firebase-admin/app';
// // import { getMessaging } from 'firebase-admin/messaging';
// // import Redis from 'ioredis';
// // import mongoose from 'mongoose';
// // import redisConfig from '../config/database/redis.config.js';
// // import userEmitter from '../events/emitters/user.emitter.js';
// // import logger from '../utils/logger.util.js';
// // import { AuditLog, User, Device } from '../models/index.js';
// // import EmailService from './email.service.js';
// // import SMSService from './sms.service.js';
// // import notificationConfig from '../config/notifications/notification.config.js';

// // // Initialize Firebase Admin SDK
// // initializeApp({
// //   credential: notificationConfig.firebaseCredentials,
// // });
// // const messaging = getMessaging();

// // // Redis client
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

// // // Notification MongoDB Schema
// // const NotificationSchema = new mongoose.Schema({
// //   id: { type: String, required: true, unique: true },
// //   type: {
// //     type: String,
// //     enum: ['info', 'success', 'warning', 'error', 'marketing', 'system'],
// //     default: 'info',
// //   },
// //   title: { type: String, required: true, maxlength: 50 },
// //   body: { type: String, required: true, maxlength: 150 },
// //   icon: { type: String, default: notificationConfig.defaultIcon },
// //   badge: { type: String, default: notificationConfig.defaultBadge },
// //   image: { type: String, default: null },
// //   tag: { type: String, default: null },
// //   data: { type: Map, of: String, default: {} },
// //   actions: [{ title: String, action: String }],
// //   timestamp: { type: Date, default: Date.now },
// //   priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
// //   category: { type: String, default: 'general' },
// //   silent: { type: Boolean, default: false },
// //   requireInteraction: { type: Boolean, default: false },
// //   ttl: { type: Number, default: 86400 }, // 24 hours
// //   scheduledAt: { type: Date, default: null },
// //   expiresAt: { type: Date, default: null },
// //   userId: { type: String, required: true, index: true },
// //   deviceTokens: [{ type: String }],
// //   channels: {
// //     type: [String],
// //     enum: ['web', 'mobile', 'email', 'sms'],
// //     default: ['web'],
// //   },
// //   metadata: {
// //     createdAt: { type: Date, default: Date.now },
// //     updatedAt: { type: Date, default: Date.now },
// //     status: {
// //       type: String,
// //       enum: ['pending', 'sent', 'delivered', 'failed', 'expired'],
// //       default: 'pending',
// //     },
// //     deliveryAttempts: { type: Number, default: 0 },
// //     clickCount: { type: Number, default: 0 },
// //   },
// // });

// // // Ensure sharding on userId
// // NotificationSchema.index({ userId: 'hashed' });

// // // Notification Model
// // const Notification = mongoose.model('Notification', NotificationSchema);

// // class NotificationService {
// //   // Generate unique notification ID
// //   static generateId() {
// //     return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
// //   }

// //   // Validate notification data
// //   static validateNotification(data) {
// //     const errors = [];

// //     if (!data.title && !data.body) errors.push('Either title or body is required');
// //     if (data.title && data.title.length > 50) errors.push('Title must be 50 characters or less');
// //     if (data.body && data.body.length > 150) errors.push('Body must be 150 characters or less');
// //     if (!['info', 'success', 'warning', 'error', 'marketing', 'system'].includes(data.type)) {
// //       errors.push('Invalid notification type');
// //     }
// //     if (!['low', 'normal', 'high', 'urgent'].includes(data.priority)) {
// //       errors.push('Invalid priority level');
// //     }

// //     return { isValid: errors.length === 0, errors };
// //   }

// //   // Send notification
// //   static async sendNotification(data, ipAddress) {
// //     try {
// //       const validation = this.validateNotification(data);
// //       if (!validation.isValid) {
// //         throw new Error(`Validation failed: ${validation.errors.join(', ')}`);
// //       }

// //       const user = await User.findById(data.userId);
// //       if (!user) throw new Error('User not found');

// //       // Rate limit notifications (10/min per user)
// //       const rateLimitKey = `notification_rate:${data.userId}`;
// //       const count = await redisClient.incr(rateLimitKey);
// //       if (count === 1) await redisClient.expire(rateLimitKey, 60);
// //       if (count > 10) throw new Error('Notification rate limit exceeded');

// //       // Fetch device tokens
// //       const devices = await Device.find({ userId: data.userId, isActive: true });
// //       const deviceTokens = devices.map((device) => device.pushToken).filter(Boolean);

// //       const notification = new Notification({
// //         ...data,
// //         id: this.generateId(),
// //         deviceTokens,
// //         userId: data.userId,
// //       });

// //       await notification.save();

// //       // Schedule if specified
// //       if (notification.scheduledAt && new Date(notification.scheduledAt) > new Date()) {
// //         await this.scheduleNotification(notification, ipAddress);
// //         return { notificationId: notification.id, status: 'scheduled' };
// //       }

// //       // Send immediately
// //       const result = await this.sendImmediateNotification(notification, ipAddress);
// //       return result;
// //     } catch (error) {
// //       logger.error('Notification send failed', { error: error.message, userId: data.userId });
// //       throw error;
// //     }
// //   }

// //   // Send immediate notification
// //   static async sendImmediateNotification(notification, ipAddress) {
// //     try {
// //       const results = [];

// //       // Send push notification
// //       if (notification.channels.includes('web') || notification.channels.includes('mobile')) {
// //         const pushResult = await this.sendPushNotification(notification, ipAddress);
// //         results.push(pushResult);
// //       }

// //       // Send email
// //       if (notification.channels.includes('email')) {
// //         const emailResult = await this.sendEmailNotification(notification, ipAddress);
// //         results.push(emailResult);
// //       }

// //       // Send SMS
// //       if (notification.channels.includes('sms')) {
// //         const smsResult = await this.sendSMSNotification(notification, ipAddress);
// //         results.push(smsResult);
// //       }

// //       notification.metadata.status = 'sent';
// //       notification.metadata.updatedAt = new Date();
// //       notification.metadata.deliveryAttempts += 1;
// //       await notification.save();

// //       await AuditLog.logAction({
// //         userId: notification.userId,
// //         action: 'NOTIFICATION_SENT',
// //         ipAddress,
// //         status: 'SUCCESS',
// //         severity: 'LOW',
// //         metadata: {
// //           notificationId: notification.id,
// //           channels: notification.channels,
// //           type: notification.type,
// //         },
// //       });

// //       userEmitter.emit('notification:sent', {
// //         userId: notification.userId,
// //         notificationId: notification.id,
// //         channels: notification.channels,
// //         timestamp: new Date(),
// //       });

// //       return { notificationId: notification.id, status: 'sent', results };
// //     } catch (error) {
// //       notification.metadata.status = 'failed';
// //       notification.metadata.updatedAt = new Date();
// //       await notification.save();

// //       await AuditLog.logAction({
// //         userId: notification.userId,
// //         action: 'NOTIFICATION_FAILED',
// //         ipAddress,
// //         status: 'FAILED',
// //         severity: 'MEDIUM',
// //         metadata: { notificationId: notification.id, error: error.message },
// //       });

// //       logger.error('Immediate notification failed', { error: error.message, notificationId: notification.id });
// //       throw error;
// //     }
// //   }

// //   // Send push notification via Firebase
// //   static async sendPushNotification(notification, ipAddress) {
// //     try {
// //       if (!notification.deviceTokens.length) {
// //         return { type: 'push', status: 'skipped', message: 'No device tokens' };
// //       }

// //       const message = {
// //         notification: {
// //           title: notification.title,
// //           body: notification.body,
// //         },
// //         data: {
// //           notificationId: notification.id,
// //           type: notification.type,
// //           priority: notification.priority,
// //           clickAction: notification.data.clickAction || '/',
// //         },
// //         android: {
// //           notification: {
// //             icon: notification.icon,
// //             tag: notification.tag,
// //             channelId: notification.category,
// //             priority: this.getPlatformPriority('android', notification.priority),
// //           },
// //           ttl: notification.ttl,
// //         },
// //         apns: {
// //           payload: {
// //             aps: {
// //               alert: { title: notification.title, body: notification.body },
// //               badge: notification.data.badgeCount || 1,
// //               sound: notification.silent ? null : 'default',
// //               category: notification.category,
// //             },
// //           },
// //           headers: {
// //             'apns-priority': this.getPlatformPriority('ios', notification.priority),
// //             'apns-expiration': notification.expiresAt
// //               ? Math.floor(new Date(notification.expiresAt).getTime() / 1000)
// //               : 0,
// //           },
// //         },
// //         tokens: notification.deviceTokens,
// //       };

// //       const response = await messaging.sendMulticast(message);
// //       const results = response.responses.map((res, idx) => ({
// //         deviceToken: notification.deviceTokens[idx],
// //         status: res.success ? 'sent' : 'failed',
// //         messageId: res.messageId,
// //         error: res.error?.message || null,
// //       }));

// //       return { type: 'push', status: 'sent', results };
// //     } catch (error) {
// //       logger.error('Push notification failed', { error: error.message, notificationId: notification.id });
// //       return { type: 'push', status: 'failed', error: error.message };
// //     }
// //   }

// //   // Send email notification
// //   static async sendEmailNotification(notification, ipAddress) {
// //     try {
// //       const user = await User.findById(notification.userId);
// //       if (!user.email) {
// //         return { type: 'email', status: 'skipped', message: 'No email address' };
// //       }

// //       const result = await EmailService.sendEmail(
// //         user.email,
// //         notification.title,
// //         'notification',
// //         { body: notification.body, clickAction: notification.data.clickAction },
// //         notification.userId,
// //         ipAddress
// //       );

// //       return { type: 'email', status: 'sent', result };
// //     } catch (error) {
// //       logger.error('Email notification failed', { error: error.message, notificationId: notification.id });
// //       return { type: 'email', status: 'failed', error: error.message };
// //     }
// //   }

// //   // Send SMS notification
// //   static async sendSMSNotification(notification, ipAddress) {
// //     try {
// //       const userProfile = await UserProfile.findOne({ userId: notification.userId });
// //       if (!userProfile?.phoneNumber) {
// //         return { type: 'sms', status: 'skipped', message: 'No phone number' };
// //       }

// //       const result = await SMSService.sendSMS(
// //         userProfile.phoneNumber,
// //         notification.body,
// //         notification.userId,
// //         ipAddress
// //       );

// //       return { type: 'sms', status: 'sent', result };
// //     } catch (error) {
// //       logger.error('SMS notification failed', { error: error.message, notificationId: notification.id });
// //       return { type: 'sms', status: 'failed', error: error.message };
// //     }
// //   }

// //   // Schedule notification
// //   static async scheduleNotification(notification, ipAddress) {
// //     try {
// //       const scheduleTime = new Date(notification.scheduledAt);
// //       const delay = scheduleTime.getTime() - Date.now();

// //       setTimeout(async () => {
// //         await this.sendImmediateNotification(notification, ipAddress);
// //       }, delay);

// //       notification.metadata.status = 'scheduled';
// //       await notification.save();

// //       await AuditLog.logAction({
// //         userId: notification.userId,
// //         action: 'NOTIFICATION_SCHEDULED',
// //         ipAddress,
// //         status: 'SUCCESS',
// //         severity: 'LOW',
// //         metadata: { notificationId: notification.id, scheduledAt: notification.scheduledAt },
// //       });

// //       userEmitter.emit('notification:scheduled', {
// //         userId: notification.userId,
// //         notificationId: notification.id,
// //         scheduledAt: notification.scheduledAt,
// //        timestamp: new Date(), // ✅ Correct

// //       });

// //       return { notificationId: notification.id, status: 'scheduled', scheduledAt: notification.scheduledAt };
// //     } catch (error) {
// //       logger.error('Notification scheduling failed', { error: error.message, notificationId: notification.id });
// //       throw error;
// //     }
// //   }

// //   // Track notification click
// //   static async trackNotificationClick(notificationId, userId, ipAddress) {
// //     try {
// //       const notification = await Notification.findOne({ id: notificationId, userId });
// //       if (!notification) throw new Error('Notification not found');

// //       notification.metadata.clickCount += 1;
// //       notification.metadata.updatedAt = new Date();
// //       await notification.save();

// //       await AuditLog.logAction({
// //         userId,
// //         action: 'NOTIFICATION_CLICKED',
// //         ipAddress,
// //         status: 'SUCCESS',
// //         severity: 'LOW',
// //         metadata: { notificationId, clickCount: notification.metadata.clickCount },
// //       });

// //       userEmitter.emit('notification:clicked', {
// //         userId,
// //         notificationId,
// //         timestamp: new Date(),
// //       });

// //       return { success: true, clickCount: notification.metadata.clickCount };
// //     } catch (error) {
// //       logger.error('Notification click tracking failed', { error: error.message, notificationId });
// //       throw error;
// //     }
// //   }

// //   // Get notification analytics
// //   static async getNotificationAnalytics(userId, { startDate, endDate, channel } = {}) {
// //     try {
// //       const query = { userId };
// //       if (startDate || endDate) {
// //         query.createdAt = {};
// //         if (startDate) query.createdAt.$gte = new Date(startDate);
// //         if (endDate) query.createdAt.$lte = new Date(endDate);
// //       }
// //       if (channel) query.channels = channel;

// //       const analytics = await Notification.aggregate([
// //         { $match: query },
// //         {
// //           $group: {
// //             _id: {
// //               date: { $dateToString: { format: '%Y-%m-%d', date: '$metadata.createdAt' } },
// //               status: '$metadata.status',
// //             },
// //             count: { $sum: 1 },
// //             clicks: { $sum: '$metadata.clickCount' },
// //           },
// //         },
// //         {
// //           $group: {
// //             _id: '$_id.date',
// //             metrics: {
// //               $push: {
// //                 status: '$_id.status',
// //                 count: '$count',
// //                 clicks: '$clicks',
// //               },
// //             },
// //           },
// //         },
// //         { $sort: { _id: 1 } },
// //       ]);

// //       return analytics.map((item) => ({
// //         date: item._id,
// //         total: item.metrics.reduce((sum, m) => sum + m.count, 0),
// //         sent: item.metrics.find((m) => m.status === 'sent')?.count || 0,
// //         delivered: item.metrics.find((m) => m.status === 'delivered')?.count || 0,
// //         failed: item.metrics.find((m) => m.status === 'failed')?.count || 0,
// //         clicks: item.metrics.reduce((sum, m) => sum + m.clicks, 0),
// //       }));
// //     } catch (error) {
// //       logger.error('Notification analytics retrieval failed', { error: error.message, userId });
// //       throw error;
// //     }
// //   }

// //   // Get platform priority
// //   static getPlatformPriority(platform, priority) {
// //     const priorityMap = {
// //       android: { low: 'min', normal: 'default', high: 'high', urgent: 'max' },
// //       ios: { low: '5', normal: '5', high: '10', urgent: '10' },
// //       web: { low: 'very-low', normal: 'normal', high: 'high', urgent: 'high' },
// //     };
// //     return priorityMap[platform][priority] || priorityMap[platform].normal;
// //   }

// //   // Subscribe device for push notifications
// //   static async subscribeDevice(userId, deviceId, pushToken, ipAddress) {
// //     try {
// //       const device = await Device.findOne({ deviceId, userId, isActive: true });
// //       if (!device) throw new Error('Device not found');

// //       device.pushToken = pushToken;
// //       await device.save();

// //       await AuditLog.logAction({
// //         userId,
// //         action: 'DEVICE_SUBSCRIBED',
// //         ipAddress,
// //         status: 'SUCCESS',
// //         severity: 'LOW',
// //         metadata: { deviceId, pushToken: pushToken.slice(0, 10) + '...' },
// //       });

// //       userEmitter.emit('device:subscribed', {
// //         userId,
// //         deviceId,
// //         timestamp: new Date(),
// //       });

// //       return { success: true };
// //     } catch (error) {
// //       logger.error('Device subscription failed', { error: error.message, userId, deviceId });
// //       throw error;
// //     }
// //   }

// //   // Unsubscribe device from push notifications
// //   static async unsubscribeDevice(userId, deviceId, ipAddress) {
// //     try {
// //       const device = await Device.findOne({ deviceId, userId, isActive: true });
// //       if (!device) throw new Error('Device not found');

// //       device.pushToken = null;
// //       await device.save();

// //       await AuditLog.logAction({
// //         userId,
// //         action: 'DEVICE_UNSUBSCRIBED',
// //         ipAddress,
// //         status: 'SUCCESS',
// //         severity: 'LOW',
// //         metadata: { deviceId },
// //       });

// //       userEmitter.emit('device:unsubscribed', {
// //         userId,
// //         deviceId,
// //         timestamp: new Date(),
// //       });

// //       return { success: true };
// //     } catch (error) {
// //       logger.error('Device unsubscription failed', { error: error.message, userId, deviceId });
// //       throw error;
// //     }
// //   }
// // }

// // export default NotificationService;



// // src/services/notification.service.js

// import { initializeApp, cert } from 'firebase-admin/app';
// import { getMessaging } from 'firebase-admin/messaging';
// import Redis from 'ioredis';
// import mongoose from 'mongoose';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { AuditLog, User, Device, UserProfile } from '../models/index.js';
// import EmailService from './email.service.js';
// import SMSService from './sms.service.js';
// import notificationConfig from '../config/notifications/notification.config.js';

// // ✅ Initialize Firebase Admin SDK with proper credentials
// initializeApp({
//   credential: cert(notificationConfig.firebaseCredentials),
// });
// const messaging = getMessaging();

// // ✅ Redis client with retry logic
// const redisClient = new Redis(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     maxRetriesPerRequest: 10,
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
//       if (times > 10) {
//         logger.error('Redis retry time exhausted');
//         return null;
//       }
//       return delay;
//     },
//   },
// });

// // ✅ Mongoose Notification Schema
// const NotificationSchema = new mongoose.Schema({
//   id: { type: String, required: true, unique: true },
//   type: {
//     type: String,
//     enum: ['info', 'success', 'warning', 'error', 'marketing', 'system'],
//     default: 'info',
//   },
//   title: { type: String, required: true, maxlength: 50 },
//   body: { type: String, required: true, maxlength: 150 },
//   icon: { type: String, default: notificationConfig.defaultIcon },
//   badge: { type: String, default: notificationConfig.defaultBadge },
//   image: { type: String, default: null },
//   tag: { type: String, default: null },
//   data: { type: Map, of: String, default: {} },
//   actions: [{ title: String, action: String }],
//   timestamp: { type: Date, default: Date.now },
//   priority: { type: String, enum: ['low', 'normal', 'high', 'urgent'], default: 'normal' },
//   category: { type: String, default: 'general' },
//   silent: { type: Boolean, default: false },
//   requireInteraction: { type: Boolean, default: false },
//   ttl: { type: Number, default: 86400 },
//   scheduledAt: { type: Date, default: null },
//   expiresAt: { type: Date, default: null },
//   userId: { type: String, required: true, index: true },
//   deviceTokens: [{ type: String }],
//   channels: {
//     type: [String],
//     enum: ['web', 'mobile', 'email', 'sms'],
//     default: ['web'],
//   },
//   metadata: {
//     createdAt: { type: Date, default: Date.now },
//     updatedAt: { type: Date, default: Date.now },
//     status: {
//       type: String,
//       enum: ['pending', 'sent', 'delivered', 'failed', 'expired'],
//       default: 'pending',
//     },
//     deliveryAttempts: { type: Number, default: 0 },
//     clickCount: { type: Number, default: 0 },
//   },
// });

// NotificationSchema.index({ userId: 'hashed' });
// const Notification = mongoose.model('Notification', NotificationSchema);
//   export default NotificationService;
