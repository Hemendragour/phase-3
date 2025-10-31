 
/**
 * stream.metrics.js
 * Professional-level Kafka stream metrics for auth-service-phase3-kafka
 * Collects metrics for stream processing
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Counter, Gauge } from 'prom-client';
import LoggerUtil from '../../utils/logger.util.js';

class StreamMetrics {
  constructor(streamName) {
    this.streamName = streamName;
    this.streamEventsProcessed = new Counter({
      name: 'kafka_stream_events_processed_total',
      help: 'Total number of events processed by stream',
      labelNames: ['stream'],
    });
    this.streamEventsFailed = new Counter({
      name: 'kafka_stream_events_failed_total',
      help: 'Total number of events failed by stream',
      labelNames: ['stream'],
    });
    this.streamStatus = new Gauge({
      name: 'kafka_stream_status',
      help: 'Stream processing status (1 = running, 0 = stopped)',
      labelNames: ['stream'],
    });
  }

  recordStreamStarted() {
    this.streamStatus.set({ stream: this.streamName }, 1);
    LoggerUtil.info('Stream started', { stream: this.streamName });
  }

  recordStreamFailed() {
    this.streamStatus.set({ stream: this.streamName }, 0);
    LoggerUtil.error('Stream failed', { stream: this.streamName });
  }

  recordEventProcessed() {
    this.streamEventsProcessed.inc({ stream: this.streamName });
    LoggerUtil.info('Stream event processed', { stream: this.streamName });
  }

  recordEventFailed() {
    this.streamEventsFailed.inc({ stream: this.streamName });
    LoggerUtil.error('Stream event failed', { stream: this.streamName });
  }
}

export default StreamMetrics;
 
