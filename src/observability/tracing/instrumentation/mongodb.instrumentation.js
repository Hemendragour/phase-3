 
/**
 * mongodb.instrumentation.js
 * Professional-level MongoDB instrumentation for auth-service-phase3-kafka
 * Traces MongoDB queries
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { MongoDBInstrumentation } from '@opentelemetry/instrumentation-mongodb';
import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

const mongoInstrumentation = new MongoDBInstrumentation({
  dbStatementSerializer: (cmd, dbName, collection) => {
    return `${cmd.name} on ${dbName}.${collection}`;
  },
  enhancedDatabaseReporting: true,
});

function initializeMongoInstrumentation() {
  try {
    mongoInstrumentation.enable();
    LoggerUtil.info('MongoDB instrumentation enabled');
  } catch (error) {
    LoggerUtil.error('MongoDB instrumentation failed', { error: error.message });
    throw error;
  }
}

export { mongoInstrumentation, initializeMongoInstrumentation };
 
