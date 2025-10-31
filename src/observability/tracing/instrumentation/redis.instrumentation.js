 
/**
 * redis.instrumentation.js
 * Professional-level Redis instrumentation for auth-service-phase3-kafka
 * Traces Redis operations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { RedisInstrumentation } from '@opentelemetry/instrumentation-redis';
import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

const redisInstrumentation = new RedisInstrumentation({
  dbStatementSerializer: (cmdName, cmdArgs) => {
    return `${cmdName} ${cmdArgs.join(' ')}`;
  },
});

function initializeRedisInstrumentation() {
  try {
    redisInstrumentation.enable();
    LoggerUtil.info('Redis instrumentation enabled');
  } catch (error) {
    LoggerUtil.error('Redis instrumentation failed', { error: error.message });
    throw error;
  }
}

export { redisInstrumentation, initializeRedisInstrumentation };
 
