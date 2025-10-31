 
/**
 * session-analysis.stream.js
 * Professional-level Kafka Streams for session analysis in auth-service-phase3-kafka
 * Analyzes session patterns for user behavior
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Kafka } from 'kafkajs';
import LoggerUtil from '../../utils/logger.util.js';
import kafkaConfig from '../config/kafka.config.js';
import topics from '../config/topics.js';
import StreamMetrics from '../metrics/stream.metrics.js';

class SessionAnalysisStream {
  constructor() {
    this.kafka = new Kafka(kafkaConfig);
    this.stream = this.kafka.streams();
    this.metrics = new StreamMetrics('session-analysis');
  }

  async start() {
    try {
      const sessionStream = this.stream
        .from(topics.authEvents.topic)
        .filter((event) => event.action === 'LOGIN_SUCCESS' || event.action === 'LOGOUT_SUCCESS')
        .groupBy((event) => event.userId)
        .windowByTime(60 * 60 * 1000) // 1 hour
        .aggregate(
          () => ({ loginCount: 0, logoutCount: 0 }),
          (agg, event) => ({
            loginCount: event.action === 'LOGIN_SUCCESS' ? agg.loginCount + 1 : agg.loginCount,
            logoutCount: event.action === 'LOGOUT_SUCCESS' ? agg.logoutCount + 1 : agg.logoutCount,
          })
        )
        .to(topics.sessionAnalysis.topic);

      await sessionStream.run();
      LoggerUtil.info('Session analysis stream started');
      this.metrics.recordStreamStarted();
    } catch (error) {
      LoggerUtil.error('Session analysis stream failed', { error: error.message });
      this.metrics.recordStreamFailed();
      throw error;
    }
  }

  async stop() {
    await this.stream.stop();
    LoggerUtil.info('Session analysis stream stopped');
  }
}

export default new SessionAnalysisStream();
 
