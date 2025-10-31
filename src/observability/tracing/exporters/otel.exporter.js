 
/**
 * otel.exporter.js
 * Professional-level OTLP exporter for auth-service-phase3-kafka
 * Exports OpenTelemetry traces to OTLP endpoint
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';
import LoggerUtil from '../../../utils/logger.util.js';

function getExporter() {
  try {
    const exporter = new OTLPTraceExporter({
      url: process.env.OTLP_ENDPOINT || 'http://collector:4318/v1/traces',
      headers: process.env.OTLP_HEADERS ? JSON.parse(process.env.OTLP_HEADERS) : {},
    });
    LoggerUtil.info('OTLP exporter configured', { endpoint: process.env.OTLP_ENDPOINT });
    return exporter;
  } catch (error) {
    LoggerUtil.error('OTLP exporter configuration failed', { error: error.message });
    throw error;
  }
}

export default { getExporter };
 
