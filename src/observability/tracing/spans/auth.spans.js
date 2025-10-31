 
/**
 * auth.spans.js
 * Professional-level span definitions for auth operations in auth-service-phase3-kafka
 * Creates spans for authentication workflows
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

function traceAuthOperation(operationName, callback) {
  return tracer.startActiveSpan(`auth.${operationName}`, async (span) => {
    try {
      const result = await callback(span);
      span.setAttribute('auth.operation', operationName);
      span.setStatus({ code: 1 }); // STATUS_OK
      LoggerUtil.info('Auth span recorded', { operationName, spanId: span.spanContext().spanId });
      return result;
    } catch (error) {
      span.setStatus({ code: 2, message: error.message }); // STATUS_ERROR
      span.recordException(error);
      LoggerUtil.error('Auth span error', { operationName, error: error.message });
      throw error;
    } finally {
      span.end();
    }
  });
}

export { traceAuthOperation };
 
