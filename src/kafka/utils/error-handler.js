 
/**
 * error-handler.js
 * Professional-level Kafka error handler for auth-service-phase3-kafka
 * Handles Kafka-specific errors with retries
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../../utils/logger.util.js';

class ErrorHandler {
  static kafkaError(error, message) {
    const err = new Error(message);
    err.originalError = error;
    err.retryable = error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT';
    LoggerUtil.error(message, { error: error.message, code: error.code });
    return err;
  }

  static async retryOperation(operation, maxRetries = 3, delay = 1000) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        if (!error.retryable || attempt === maxRetries) {
          throw error;
        }
        LoggerUtil.warn(`Retrying operation, attempt ${attempt}`, { error: error.message });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}

export default ErrorHandler;
 
