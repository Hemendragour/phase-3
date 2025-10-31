 
/**
 * cache.spans.js
 * Professional-level span definitions for cache operations in auth-service-phase3-kafka
 * Creates spans for Redis operations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { JaegerExporter } from '@opentelemetry/exporter-jaeger';
import LoggerUtil from '../../../utils/logger.util.js';

class JaegerExporterWrapper {
  static getExporter() {
    try {
      const jaegerEndpoint = process.env.JAEGER_ENDPOINT || 'http://localhost:14268/api/traces';
      
      const exporter = new JaegerExporter({
        endpoint: jaegerEndpoint,
        // Optional: Add additional configuration
        // username: process.env.JAEGER_USERNAME,
        // password: process.env.JAEGER_PASSWORD,
        // maxPacketSize: 65000
      });
      
      LoggerUtil.info('Jaeger exporter created', { endpoint: jaegerEndpoint });
      return exporter;
    } catch (error) {
      LoggerUtil.error('Failed to create Jaeger exporter', { error: error.message });
      throw error;
    }
  }
}

export default JaegerExporterWrapper;
