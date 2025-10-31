 
/**
 * response.util.js
 * Professional-level response formatting utility for auth-service-phase3-kafka
 * Standardizes API response formats
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import logger from './logger.util.js';

class ResponseUtil {
  // Success response
  static success(data = {}, message = 'Success', statusCode = 200) {
    return {
      status: 'success',
      statusCode,
      message,
      data,
      timestamp: new Date().toISOString(),
    };
  }

  // Error response
  static error(message = 'Internal Server Error', statusCode = 500, errors = []) {
    logger.error('API error response', { message, statusCode, errors });
    return {
      status: 'error',
      statusCode,
      message,
      errors,
      timestamp: new Date().toISOString(),
    };
  }

  // Validation error response
  static validationError(errors, message = 'Validation Failed', statusCode = 400) {
    logger.warn('Validation error response', { message, errors });
    return {
      status: 'error',
      statusCode,
      message,
      errors,
      timestamp: new Date().toISOString(),
    };
  }

  // Unauthorized response
  static unauthorized(message = 'Unauthorized', statusCode = 401) {
    logger.warn('Unauthorized response', { message });
    return {
      status: 'error',
      statusCode,
      message,
      timestamp: new Date().toISOString(),
    };
  }

  // Forbidden response
  static forbidden(message = 'Forbidden', statusCode = 403) {
    logger.warn('Forbidden response', { message });
    return {
      status: 'error',
      statusCode,
      message,
      timestamp: new Date().toISOString(),
    };
  }
}

export default ResponseUtil;
 