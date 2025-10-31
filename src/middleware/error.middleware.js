 
/**
 * error.middleware.js
 * Professional-level error handling middleware for auth-service-phase3-kafka
 * Handles uncaught errors and formats responses
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import ResponseUtil from '../utils/response.util.js';
import { AuditLog } from '../models/index.js';

const errorMiddleware = (error, req, res, next) => {
  const ipAddress = req.ip;
  const userId = req.user?.userId || null;

  // Log error
  LoggerUtil.error('Unhandled error', {
    error: error.message,
    stack: error.stack,
    userId,
    ipAddress,
    path: req.path,
  });

  // Audit log
  AuditLog.logAction({
    userId,
    action: 'UNHANDLED_ERROR',
    ipAddress,
    status: 'FAILED',
    severity: 'CRITICAL',
    metadata: { error: error.message, path: req.path },
  }).catch((auditError) =>
    LoggerUtil.error('Audit log failed', { error: auditError.message })
  );

  // Format response
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal server error';
  res.status(statusCode).json(ResponseUtil.error(message, statusCode));
};

export default errorMiddleware;
 
