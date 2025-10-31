 
/**
 * auth.collector.js
 * Professional-level auth metrics collector for auth-service-phase3-kafka
 * Tracks authentication failure metrics
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { authFailures } from '../custom-metrics.js';
import LoggerUtil from '../../utils/logger.util.js';
import { traceAuthOperation } from '../../observability/tracing/spans/auth.spans.js';

function collectAuthMetrics(reason, callback) {
  return traceAuthOperation('auth_attempt', async (span) => {
    try {
      const result = await callback();
      LoggerUtil.info('Auth metric collected', { reason });
      return result;
    } catch (error) {
      authFailures.labels({ reason }).inc();
      LoggerUtil.error('Auth metric collection failed', { reason, error: error.message });
      throw error;
    }
  });
}

export { collectAuthMetrics };
 
