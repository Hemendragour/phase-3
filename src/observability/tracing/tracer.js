 
/**
 * tracer.js
 * Professional-level OpenTelemetry tracer setup for auth-service-phase3-kafka
 * Initializes tracing provider and exporters
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { Resource } from '@opentelemetry/resources';
import { SemanticResourceAttributes } from '@opentelemetry/semantic-conventions';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import JaegerExporter from './exporters/jaeger.exporter.js'; // ✅ Correct import
import ZipkinExporter from './exporters/zipkin.exporter.js';
import OTLPExporter from './exporters/otel.exporter.js';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const provider = new NodeTracerProvider({
  resource: new Resource({
    [SemanticResourceAttributes.SERVICE_NAME]: 'auth-service',
    [SemanticResourceAttributes.SERVICE_VERSION]: '1.0.0',
    [SemanticResourceAttributes.DEPLOYMENT_ENVIRONMENT]: process.env.NODE_ENV || 'production',
  }),
});

// Add exporters based on environment configuration
const exporters = [];
if (process.env.JAEGER_ENDPOINT) exporters.push(JaegerExporter.getExporter());
if (process.env.ZIPKIN_ENDPOINT) exporters.push(ZipkinExporter.getExporter());
if (process.env.OTLP_ENDPOINT) exporters.push(OTLPExporter.getExporter());

exporters.forEach((exporter) => {
  provider.addSpanProcessor(new BatchSpanProcessor(exporter, {
    maxQueueSize: 1000,
    maxExportBatchSize: 100,
    scheduledDelayMillis: 5000,
  }));
});

// Register the tracer provider
provider.register();

const tracer = provider.getTracer('auth-service-tracer');

async function initializeTracer() {
  try {
    LoggerUtil.info('OpenTelemetry tracer initialized', { exporters: exporters.map((e) => e.constructor.name) });
    
    // Log tracer initialization audit event
    await AuditProducer.connect();
    await AuditProducer.sendAuditEvent({
      eventId: uuidv4(),
      userId: null,
      action: 'TRACER_INITIALIZED',
      ipAddress: 'system',
      status: 'SUCCESS',
      severity: 'LOW',
      timestamp: new Date().toISOString(),
      metadata: { exporters: exporters.map((e) => e.constructor.name) },
    });
  } catch (error) {
    LoggerUtil.error('Tracer initialization failed', { error: error.message });
    await AuditProducer.connect();
    await AuditProducer.sendAuditEvent({
      eventId: uuidv4(),
      userId: null,
      action: 'TRACER_INIT_FAILED',
      ipAddress: 'system',
      status: 'ERROR',
      severity: 'HIGH',
      timestamp: new Date().toISOString(),
      metadata: { error: error.message },
    });
    throw error;
  } finally {
    await AuditProducer.disconnect().catch((err) =>
      LoggerUtil.error('Producer disconnect failed', { error: err.message })
    );
  }
}

export { tracer, initializeTracer };
 
