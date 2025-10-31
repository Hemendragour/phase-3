//  // src/controllers/analytics.controller.js
// import { v4 as uuidv4 } from 'uuid';
// import LoggerUtil from '../utils/logger.util.js';
// import AuditProducer from '../kafka/producers/audit.producer.js';

// export const getAnalytics = async (req, res) => {
//   try {
//     const { userId } = req.query; // Example query param
//     const correlationId = req.correlationId || uuidv4();

//     LoggerUtil.info('Analytics request received', { userId, correlationId });

//     // Placeholder analytics data
//     const analyticsData = {
//       userId: userId || 'anonymous',
//       loginAttempts: 10,
//       lastLogin: new Date().toISOString(),
//     };

//     // Send audit event to Kafka
//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: userId || null,
//       action: 'ANALYTICS_REQUEST',
//       ipAddress: req.ip || 'unknown',
//       status: 'SUCCESS',
//       severity: 'LOW',
//       timestamp: new Date().toISOString(),
//       metadata: { path: req.path, query: req.query, correlationId },
//     });

//     res.status(200).json({
//       status: 'success',
//       data: analyticsData,
//       correlationId,
//     });
//   } catch (error) {
//     LoggerUtil.error('Analytics request failed', { error: error.message, correlationId: req.correlationId });

//     await AuditProducer.connect();
//     await AuditProducer.sendAuditEvent({
//       eventId: uuidv4(),
//       userId: null,
//       action: 'ANALYTICS_REQUEST_FAILED',
//       ipAddress: req.ip || 'unknown',
//       status: 'ERROR',
//       severity: 'MEDIUM',
//       timestamp: new Date().toISOString(),
//       metadata: { error: error.message, correlationId: req.correlationId },
//     });

//     res.status(500).json({
//       status: 'error',
//       message: 'Failed to retrieve analytics',
//       correlationId: req.correlationId,
//     });
//   } finally {
//     await AuditProducer.disconnect().catch((err) =>
//       LoggerUtil.error('Producer disconnect failed', { error: err.message })
//     );
//   }
// };


// src/controllers/analytics.controller.js
import { v4 as uuidv4 } from 'uuid';
import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';

class AnalyticsController {
    static async getUserAnalytics(userId, startDate, endDate) {
        const correlationId = uuidv4();

        try {
            LoggerUtil.info('User analytics request received', { userId, startDate, endDate, correlationId });

            // TODO: Replace with actual database queries
            const analyticsData = {
                userId,
                period: {
                    startDate: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
                    endDate: endDate || new Date().toISOString()
                },
                metrics: {
                    totalLogins: Math.floor(Math.random() * 100),
                    failedLogins: Math.floor(Math.random() * 10),
                    averageSessionDuration: Math.floor(Math.random() * 3600),
                    lastLogin: new Date().toISOString(),
                    devicesUsed: Math.floor(Math.random() * 5) + 1,
                    locationsAccessed: Math.floor(Math.random() * 3) + 1
                },
                security: {
                    passwordChanges: Math.floor(Math.random() * 3),
                    twoFactorEnabled: Math.random() > 0.5,
                    suspiciousActivities: Math.floor(Math.random() * 2)
                }
            };

            // Send audit event
            await AuditProducer.connect();
            await AuditProducer.sendAuditEvent({
                eventId: uuidv4(),
                userId,
                action: 'USER_ANALYTICS_REQUEST',
                ipAddress: 'system',
                status: 'SUCCESS',
                severity: 'LOW',
                timestamp: new Date().toISOString(),
                metadata: { userId, startDate, endDate, correlationId }
            });

            return {
                status: 'success',
                data: analyticsData,
                correlationId
            };
        } catch (error) {
            LoggerUtil.error('User analytics retrieval failed', {
                userId,
                error: error.message,
                correlationId
            });

            await AuditProducer.sendAuditEvent({
                eventId: uuidv4(),
                userId,
                action: 'USER_ANALYTICS_REQUEST_FAILED',
                ipAddress: 'system',
                status: 'ERROR',
                severity: 'MEDIUM',
                timestamp: new Date().toISOString(),
                metadata: { userId, error: error.message, correlationId }
            });

            throw error;
        } finally {
            await AuditProducer.disconnect().catch((err) =>
                LoggerUtil.error('Producer disconnect failed', { error: err.message })
            );
        }
    }

    static async getSystemAnalytics(startDate, endDate) {
        const correlationId = uuidv4();

        try {
            LoggerUtil.info('System analytics request received', { startDate, endDate, correlationId });

            // TODO: Replace with actual database queries
            const analyticsData = {
                period: {
                    startDate: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
                    endDate: endDate || new Date().toISOString()
                },
                users: {
                    totalUsers: Math.floor(Math.random() * 10000) + 1000,
                    activeUsers: Math.floor(Math.random() * 5000) + 500,
                    newUsers: Math.floor(Math.random() * 100) + 10,
                    deletedUsers: Math.floor(Math.random() * 50)
                },
                authentication: {
                    totalLoginAttempts: Math.floor(Math.random() * 50000) + 10000,
                    successfulLogins: Math.floor(Math.random() * 45000) + 9000,
                    failedLogins: Math.floor(Math.random() * 5000) + 1000,
                    averageLoginTime: (Math.random() * 2 + 0.5).toFixed(2) + 's'
                },
                security: {
                    passwordResets: Math.floor(Math.random() * 500) + 100,
                    twoFactorAdoptions: Math.floor(Math.random() * 1000) + 200,
                    blockedIPs: Math.floor(Math.random() * 100) + 10,
                    suspiciousActivities: Math.floor(Math.random() * 50) + 5
                },
                performance: {
                    averageResponseTime: (Math.random() * 100 + 50).toFixed(2) + 'ms',
                    uptime: (99 + Math.random()).toFixed(3) + '%',
                    peakConcurrentUsers: Math.floor(Math.random() * 1000) + 500
                }
            };

            // Send audit event
            await AuditProducer.connect();
            await AuditProducer.sendAuditEvent({
                eventId: uuidv4(),
                userId: null,
                action: 'SYSTEM_ANALYTICS_REQUEST',
                ipAddress: 'system',
                status: 'SUCCESS',
                severity: 'LOW',
                timestamp: new Date().toISOString(),
                metadata: { startDate, endDate, correlationId }
            });

            return {
                status: 'success',
                data: analyticsData,
                correlationId
            };
        } catch (error) {
            LoggerUtil.error('System analytics retrieval failed', {
                error: error.message,
                correlationId
            });

            await AuditProducer.sendAuditEvent({
                eventId: uuidv4(),
                userId: null,
                action: 'SYSTEM_ANALYTICS_REQUEST_FAILED',
                ipAddress: 'system',
                status: 'ERROR',
                severity: 'MEDIUM',
                timestamp: new Date().toISOString(),
                metadata: { error: error.message, correlationId }
            });

            throw error;
        } finally {
            await AuditProducer.disconnect().catch((err) =>
                LoggerUtil.error('Producer disconnect failed', { error: err.message })
            );
        }
    }
}

export default AnalyticsController;
