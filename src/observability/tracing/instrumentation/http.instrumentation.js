 
/**
 * http.instrumentation.js
 * Professional-level HTTP instrumentation for auth-service-phase3-kafka
 * Traces HTTP requests using OpenTelemetry
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';
import { tracer } from '../tracer.js';
import LoggerUtil from '../../../utils/logger.util.js';

const httpInstrumentation = new HttpInstrumentation({
  ignoreIncomingPaths: ['/health', '/metrics'],
  requestHook: (span, request) => {
    span.setAttribute('http.user_agent', request.headers['user-agent'] || 'unknown');
    span.setAttribute('http.client_ip', request.headers['x-forwarded-for'] || request.socket.remoteAddress);
    LoggerUtil.info('HTTP request traced', { spanId: span.spanContext().spanId });
  },
  responseHook: (span, response) => {
    span.setAttribute('http.status_code', response.statusCode);
  },
});

function initializeHttpInstrumentation() {
  try {
    httpInstrumentation.enable();
    LoggerUtil.info('HTTP instrumentation enabled');
  } catch (error) {
    LoggerUtil.error('HTTP instrumentation failed', { error: error.message });
    throw error;
  }
}

export { httpInstrumentation, initializeHttpInstrumentation };
 
