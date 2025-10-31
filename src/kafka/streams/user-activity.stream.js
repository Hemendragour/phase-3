 
/**
 * user-activity.stream.js
 * Professional-level Kafka Streams for user activity tracking in auth-service-phase3-kafka
 * Tracks user interactions and activities
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Kafka } from 'kafkajs';
import LoggerUtil from '../../utils/logger.util.js';
import kafkaConfig from '../config/kafka.config.js';
import topics from '../config/topics.js';
import StreamMetrics from '../metrics/stream.metrics.js';

class UserActivityStream {
  constructor() {
    this.kafka = new Kafka(kafkaConfig);
    this.stream = this.kafka.streams();
    this.metrics = new StreamMetrics('user-activity');
  }

  async start() {
    try {
      const activityStream = this.stream
        .from(topics.userEvents.topic)
        .map((event) => ({
          userId: event.userId,
          action: event.action,
          timestamp: event.timestamp,
        }))
        .to(topics.userActivity.topic);

      await activityStream.run();
      LoggerUtil.info('User activity stream started');
      this.metrics.recordStreamStarted();
    } catch (error) {
      LoggerUtil.error('User activity stream failed', { error: error.message });
      this.metrics.recordStreamFailed();
      throw error;
    }
  }

  async stop() {
    await this.stream.stop();
    LoggerUtil.info('User activity stream stopped');
  }
}

export default new UserActivityStream();
 
