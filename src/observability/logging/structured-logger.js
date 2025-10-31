 
/**
 * structured-logger.js
 * Professional-level structured logging setup for auth-service-phase3-kafka
 * Uses Winston for JSON logging
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import winston from 'winston';
import LoggerUtil from '../../utils/logger.util.js';
import { getCorrelationId } from './correlation-id.js';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json(),
    winston.format.metadata({
      fillExcept: ['message', 'level', 'timestamp'],
    }),
    winston.format((info) => {
      info.correlationId = getCorrelationId();
      return info;
    })()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/app.log' }),
  ],
});

function initializeStructuredLogger() {
  try {
    LoggerUtil.info('Structured logger initialized', { transports: ['console', 'file'] });
  } catch (error) {
    console.error('Structured logger initialization failed', error); // Fallback to console
    throw error;
  }
}

export { logger, initializeStructuredLogger };
 
