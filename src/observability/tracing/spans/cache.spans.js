 
/**
 * cache.spans.js
 * Professional-level span definitions for cache operations in auth-service-phase3-kafka
 * Creates spans for Redis operations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

function traceCacheOperation(operationName, key, callback) {
  return tracer.startActiveSpan(`cache.${operationName}`, async (span) => {
    try {
      span.setAttribute('cache.system', 'redis');
      span.setAttribute('cache.key', key);
      const result = await callback(span);
      span.setStatus({ code: 1 }); // STATUS_OK
      LoggerUtil.info('Cache span recorded', { operationName, key, spanId: span.spanContext().spanId });
      return result;
    } catch (error) {
      span.setStatus({ code: 2, message: error.message }); // STATUS_ERROR
      span.recordException(error);
      LoggerUtil.error('Cache span error', { operationName, key, error: error.message });
      throw error;
    } finally {
      span.end();
    }
  });
}

export { traceCacheOperation };
 
