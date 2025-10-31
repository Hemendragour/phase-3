 
/**
 * security.middleware.js
 * Professional-level security middleware for auth-service-phase3-kafka
 * Applies security headers and CSRF protection
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import csrf from 'csurf';
import LoggerUtil from '../utils/logger.util.js';
import ResponseUtil from '../utils/response.util.js';
import securityConfig from '../config/security/security.config.js';
import { AuditLog } from '../models/index.js';

const securityMiddleware = (req, res, next) => {
  const ipAddress = req.ip;

  try {
    // Set security headers
    res.set({
      'Strict-Transport-Security': `max-age=${securityConfig.headers.hsts.maxAge}; includeSubDomains; preload`,
      'X-Content-Type-Options': securityConfig.headers.noSniff ? 'nosniff' : '',
      'X-Frame-Options': securityConfig.headers.frameGuard,
      'X-XSS-Protection': securityConfig.headers.xssProtection ? '1; mode=block' : '0',
      'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'",
    });

    // Apply CSRF protection if enabled
    if (securityConfig.csrf.enabled) {
      const csrfProtection = csrf({
        cookie: securityConfig.csrf.cookie,
      });
      return csrfProtection(req, res, (err) => {
        if (err) {
          LoggerUtil.error('CSRF validation failed', { error: err.message, ipAddress });
          AuditLog.logAction({
            userId: req.user?.userId || null,
            action: 'CSRF_VALIDATION_FAILED',
            ipAddress,
            status: 'FAILED',
            severity: 'HIGH',
            metadata: { error: err.message },
          });
          return res.status(403).json(ResponseUtil.forbidden('Invalid CSRF token'));
        }
        LoggerUtil.info('Security headers applied', { ipAddress });
        next();
      });
    }

    LoggerUtil.info('Security headers applied', { ipAddress });
    next();
  } catch (error) {
    LoggerUtil.error('Security middleware failed', { error: error.message, ipAddress });
    return res.status(500).json(ResponseUtil.error('Internal server error'));
  }
};

export default securityMiddleware;
 
