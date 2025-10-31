 
/**
 * cors.middleware.js
 * Professional-level CORS middleware for auth-service-phase3-kafka
 * Configures CORS based on security.config.js
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import cors from 'cors';
import LoggerUtil from '../utils/logger.util.js';
import securityConfig from '../config/security/security.config.js';

const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin || securityConfig.cors.origin.includes(origin)) {
      callback(null, true);
    } else {
      LoggerUtil.warn('CORS request blocked', { origin });
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: securityConfig.cors.methods,
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: securityConfig.cors.credentials,
  maxAge: securityConfig.cors.maxAge,
});

export default (req, res, next) => {
  corsMiddleware(req, res, (err) => {
    if (err) {
      LoggerUtil.error('CORS middleware failed', { error: err.message, ipAddress: req.ip });
      return res.status(403).json({ success: false, error: 'CORS policy violation' });
    }
    next();
  });
};
 
