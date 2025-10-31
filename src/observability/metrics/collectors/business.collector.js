 
/**
 * business.collector.js
 * Professional-level business metrics collector for auth-service-phase3-kafka
 * Tracks business-specific metrics (e.g., user registrations)
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import promClient from 'prom-client';
import LoggerUtil from '../../utils/logger.util.js';
import { traceAuthOperation } from '../../observability/tracing/spans/auth.spans.js';

const userRegistrations = new promClient.Counter({
  name: 'auth_service_user_registrations_total',
  help: 'Total number of user registrations',
  labelNames: ['source'],
});

function collectBusinessMetrics(eventType, callback) {
  return traceAuthOperation(eventType, async (span) => {
    try {
      const result = await callback();
      if (eventType === 'user_registration') {
        userRegistrations.labels({ source: 'api' }).inc();
        LoggerUtil.info('Business metric collected', { eventType });
      }
      return result;
    } catch (error) {
      LoggerUtil.error('Business metric collection failed', { eventType, error: error.message });
      throw error;
    }
  });
}

export { collectBusinessMetrics };
 
