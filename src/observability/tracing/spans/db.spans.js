
/**
 * db.spans.js
 * Professional-level span definitions for database operations in auth-service-phase3-kafka
 * Creates spans for MongoDB queries
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

function traceDbOperation(operationName, collection, callback) {
    return tracer.startActiveSpan(`db.${operationName}`, async (span) => {
        try {
            span.setAttribute('db.system', 'mongodb');
            span.setAttribute('db.collection', collection);
            const result = await callback(span);
            span.setStatus({ code: 1 }); // STATUS_OK
            LoggerUtil.info('DB span recorded', { operationName, collection, spanId: span.spanContext().spanId });
            return result;
        } catch (error) {
            span.setStatus({ code: 2, message: error.message }); // STATUS_ERROR
            span.recordException(error);
            LoggerUtil.error('DB span error', { operationName, collection, error: error.message });
            throw error;
        } finally {
            span.end();
        }
    });
}

export { traceDbOperation };
