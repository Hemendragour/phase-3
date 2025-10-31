
/**
 * audit.middleware.js
 * Professional-level audit logging middleware for auth-service-phase3-kafka
 * Logs requests to AuditLog and Kafka
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import KafkaUtil from '../utils/kafka.util.js';
import { AuditLog } from '../models/index.js';

const auditMiddleware = async (req, res, next) => {
  const ipAddress = req.ip;
  const userId = req.user?.userId || null;
  const startTime = Date.now();

  try {
    // Capture response details
    const originalJson = res.json;
    res.json = async (data) => {
      const duration = Date.now() - startTime;
      const statusCode = res.statusCode;

      // Log to AuditLog
      await AuditLog.logAction({
        userId,
        action: `${req.method}_${req.path.replace(/\//g, '_').toUpperCase()}`,
        ipAddress,
        status: statusCode >= 200 && statusCode < 300 ? 'SUCCESS' : 'FAILED',
        severity: statusCode >= 400 ? 'MEDIUM' : 'LOW',
        metadata: {
          method: req.method,
          path: req.path,
          statusCode,
          duration,
          query: req.query,
          body: req.body,
        },
      });

      // Send to Kafka
      await KafkaUtil.sendAuditEvent({
        userId,
        action: `${req.method}_${req.path.replace(/\//g, '_').toUpperCase()}`,
        ipAddress,
        status: statusCode >= 200 && statusCode < 300 ? 'SUCCESS' : 'FAILED',
        severity: statusCode >= 400 ? 'MEDIUM' : 'LOW',
        metadata: { statusCode, duration },
      });

      LoggerUtil.info('Request audited', { userId, ipAddress, path: req.path, statusCode, duration });
      return originalJson.call(res, data);
    };

    next();
  } catch (error) {
    LoggerUtil.error('Audit middleware failed', { error: error.message, userId, ipAddress });
    next();
  }
};

export default auditMiddleware;

