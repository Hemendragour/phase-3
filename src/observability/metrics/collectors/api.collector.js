 
/**
 * api.collector.js
 * Professional-level API metrics collector for auth-service-phase3-kafka
 * Tracks HTTP request duration metrics
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { httpRequestDuration } from '../custom-metrics.js';
import LoggerUtil from '../../utils/logger.util.js';
import { traceAuthOperation } from '../../observability/tracing/spans/auth.spans.js';

function collectApiMetrics(req, res, callback) {
  return traceAuthOperation('api_request', async (span) => {
    const startTime = process.hrtime();
    try {
      const result = await callback();
      const [seconds, nanoseconds] = process.hrtime(startTime);
      const duration = seconds + nanoseconds / 1e9;
      
      httpRequestDuration.labels({
        method: req.method,
        route: req.route?.path || req.path,
        status_code: res.statusCode,
      }).observe(duration);
      
      LoggerUtil.info('API metric collected', { method: req.method, path: req.path, duration });
      return result;
    } catch (error) {
      LoggerUtil.error('API metric collection failed', { method: req.method, path: req.path, error: error.message });
      throw error;
    }
  });
}

export { collectApiMetrics };
 
