 
/**
 * logger.util.js
 * Professional-level structured logging utility for auth-service-phase3-kafka
 * Provides logging with Winston for console, file, and cloud
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import winston from 'winston';
// import pkg from 'winston-cloudwatch';
// const { CloudWatchTransport } = pkg;

// import { AuditLog } from '../models/index.js';
// import loggerConfig from '../config/logging/logger.config.js';

// // Custom format for structured logging
// const customFormat = winston.format.combine(
//   winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
//   winston.format.json(),
//   winston.format.metadata(),
//   winston.format.printf(({ timestamp, level, message, metadata }) => {
//     return JSON.stringify({
//       timestamp,
//       level: level.toUpperCase(),
//       message,
//       ...metadata,
//     });
//   })
// );

// // Initialize Winston logger
// const logger = winston.createLogger({
//   level: process.env.LOG_LEVEL || 'info',
//   format: customFormat,
//   transports: [
//     new winston.transports.Console(),
//     new winston.transports.File({
//       filename: loggerConfig.logFilePath,
//       maxsize: 10485760, // 10MB
//       maxFiles: 10,
//       tailable: true,
//     }),
//     new CloudWatchTransport({
//       logGroupName: loggerConfig.cloudWatch.groupName,
//       logStreamName: loggerConfig.cloudWatch.streamName,
//       awsOptions: {
//         credentials: {
//           accessKeyId: loggerConfig.cloudWatch.accessKeyId,
//           secretAccessKey: loggerConfig.cloudWatch.secretAccessKey,
//         },
//         region: loggerConfig.cloudWatch.region,
//       },
//     }),
//   ],
//   exceptionHandlers: [
//     new winston.transports.File({ filename: loggerConfig.errorFilePath }),
//   ],
//   rejectionHandlers: [
//     new winston.transports.File({ filename: loggerConfig.errorFilePath }),
//   ],
// });

// class LoggerUtil {
//   // Log info level message
//   static info(message, metadata = {}) {
//     logger.info(message, { ...metadata, service: 'auth-service' });
//   }

//   // Log error level message
//   static async error(message, metadata = {}) {
//     logger.error(message, { ...metadata, service: 'auth-service' });

//     // Log critical errors to AuditLog
//     if (metadata.severity === 'HIGH') {
//       try {
//         await AuditLog.logAction({
//           userId: metadata.userId || null,
//           action: 'ERROR_LOGGED',
//           ipAddress: metadata.ipAddress || 'unknown',
//           status: 'ERROR',
//           severity: 'HIGH',
//           metadata: { error: message, details: metadata },
//         });
//       } catch (auditError) {
//         logger.warn('Failed to log error to AuditLog', { error: auditError.message });
//       }
//     }
//   }

//   // Log warning level message
//   static warn(message, metadata = {}) {
//     logger.warn(message, { ...metadata, service: 'auth-service' });
//   }

//   // Log debug level message
//   static debug(message, metadata = {}) {
//     if (process.env.NODE_ENV !== 'production') {
//       logger.debug(message, { ...metadata, service: 'auth-service' });
//     }
//   }

//   // Log critical system event
//   static async critical(message, metadata = {}) {
//     logger.error(message, { ...metadata, severity: 'CRITICAL', service: 'auth-service' });

//     try {
//       await AuditLog.logAction({
//         userId: metadata.userId || null,
//         action: 'CRITICAL_EVENT',
//         ipAddress: metadata.ipAddress || 'unknown',
//         status: 'ERROR',
//         severity: 'CRITICAL',
//         metadata: { error: message, details: metadata },
//       });
//     } catch (auditError) {
//       logger.warn('Failed to log critical event to AuditLog', { error: auditError.message });
//     }
//   }

//   // Rotate logs (for scheduled jobs)
//   static async rotateLogs() {
//     try {
//       logger.transports.forEach((transport) => {
//         if (transport instanceof winston.transports.File) {
//           transport.close();
//         }
//       });
//       logger.info('Logs rotated successfully', { action: 'LOG_ROTATION' });
//     } catch (error) {
//       logger.error('Log rotation failed', { error: error.message });
//     }
//   }
// }

// export default LoggerUtil;

import winston from 'winston';
import pkg from 'winston-cloudwatch';
const { CloudWatchTransport } = pkg;
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { AuditLog } from '../models/index.js';

// Get current directory for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Create logs directory if it doesn't exist
const logsDir = join(__dirname, '../../logs');
if (!existsSync(logsDir)) {
  mkdirSync(logsDir, { recursive: true });
}

// Import config after ensuring directory exists
let loggerConfig;
try {
  loggerConfig = await import('../config/logging/logger.config.js');
  loggerConfig = loggerConfig.default;
} catch (error) {
  console.warn('Logger config not found, using defaults');
  loggerConfig = {
    logFilePath: join(logsDir, 'combined.log'),
    errorFilePath: join(logsDir, 'error.log'),
    cloudWatch: {
      groupName: process.env.CLOUDWATCH_GROUP_NAME || 'auth-service',
      streamName: process.env.CLOUDWATCH_STREAM_NAME || `auth-service-${process.env.NODE_ENV || 'development'}`,
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      region: process.env.AWS_REGION || 'us-east-1',
    }
  };
}

// Ensure file paths exist
const logFilePath = loggerConfig.logFilePath || join(logsDir, 'combined.log');
const errorFilePath = loggerConfig.errorFilePath || join(logsDir, 'error.log');

// Custom format for structured logging
const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.json(),
  winston.format.metadata(),
  winston.format.printf(({ timestamp, level, message, metadata }) => {
    return JSON.stringify({
      timestamp,
      level: level.toUpperCase(),
      message,
      ...metadata,
    });
  })
);

// Initialize transports array
const transports = [
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
  }),
  new winston.transports.File({
    filename: logFilePath,
    maxsize: 10485760, // 10MB
    maxFiles: 10,
    tailable: true,
  }),
];

// Add CloudWatch transport only if credentials are available
if (
  loggerConfig.cloudWatch &&
  loggerConfig.cloudWatch.accessKeyId &&
  loggerConfig.cloudWatch.secretAccessKey
) {
  try {
    transports.push(
      new CloudWatchTransport({
        logGroupName: loggerConfig.cloudWatch.groupName,
        logStreamName: loggerConfig.cloudWatch.streamName,
        awsOptions: {
          credentials: {
            accessKeyId: loggerConfig.cloudWatch.accessKeyId,
            secretAccessKey: loggerConfig.cloudWatch.secretAccessKey,
          },
          region: loggerConfig.cloudWatch.region,
        },
        retentionInDays: 7,
        uploadRate: 2000,
        errorHandler: (err) => {
          console.error('CloudWatch Transport Error:', err);
        },
      })
    );
  } catch (error) {
    console.warn('Failed to initialize CloudWatch transport:', error.message);
  }
}

// Initialize Winston logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: customFormat,
  transports,
  exceptionHandlers: [
    new winston.transports.File({ filename: errorFilePath }),
  ],
  rejectionHandlers: [
    new winston.transports.File({ filename: errorFilePath }),
  ],
});

class LoggerUtil {
  // Log info level message
  static info(message, metadata = {}) {
    logger.info(message, { ...metadata, service: 'auth-service' });
  }

  // Log error level message
  static async error(message, metadata = {}) {
    logger.error(message, { ...metadata, service: 'auth-service' });

    // Log critical errors to AuditLog
    if (metadata.severity === 'HIGH' && AuditLog && AuditLog.logAction) {
      try {
        await AuditLog.logAction({
          userId: metadata.userId || null,
          action: 'ERROR_LOGGED',
          ipAddress: metadata.ipAddress || 'unknown',
          status: 'ERROR',
          severity: 'HIGH',
          metadata: { error: message, details: metadata },
        });
      } catch (auditError) {
        logger.warn('Failed to log error to AuditLog', { error: auditError.message });
      }
    }
  }

  // Log warning level message
  static warn(message, metadata = {}) {
    logger.warn(message, { ...metadata, service: 'auth-service' });
  }

  // Log debug level message
  static debug(message, metadata = {}) {
    if (process.env.NODE_ENV !== 'production') {
      logger.debug(message, { ...metadata, service: 'auth-service' });
    }
  }

  // Log critical system event
  static async critical(message, metadata = {}) {
    logger.error(message, { ...metadata, severity: 'CRITICAL', service: 'auth-service' });

    if (AuditLog && AuditLog.logAction) {
      try {
        await AuditLog.logAction({
          userId: metadata.userId || null,
          action: 'CRITICAL_EVENT',
          ipAddress: metadata.ipAddress || 'unknown',
          status: 'ERROR',
          severity: 'CRITICAL',
          metadata: { error: message, details: metadata },
        });
      } catch (auditError) {
        logger.warn('Failed to log critical event to AuditLog', { error: auditError.message });
      }
    }
  }

  // Rotate logs (for scheduled jobs)
  static async rotateLogs() {
    try {
      logger.transports.forEach((transport) => {
        if (transport instanceof winston.transports.File) {
          transport.close();
        }
      });
      logger.info('Logs rotated successfully', { action: 'LOG_ROTATION' });
    } catch (error) {
      logger.error('Log rotation failed', { error: error.message });
    }
  }
}

export default LoggerUtil;