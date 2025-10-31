 
/**
 * zipkin.exporter.js
 * Professional-level Zipkin exporter for auth-service-phase3-kafka
 * Exports OpenTelemetry traces to Zipkin
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { ZipkinExporter } from '@opentelemetry/exporter-zipkin';
import LoggerUtil from '../../../utils/logger.util.js';

function getExporter() {
  try {
    const exporter = new ZipkinExporter({
      url: process.env.ZIPKIN_ENDPOINT || 'http://zipkin:9411/api/v2/spans',
      serviceName: 'auth-service',
    });
    LoggerUtil.info('Zipkin exporter configured', { endpoint: process.env.ZIPKIN_ENDPOINT });
    return exporter;
  } catch (error) {
    LoggerUtil.error('Zipkin exporter configuration failed', { error: error.message });
    throw error;
  }
}

export default { getExporter };
 
