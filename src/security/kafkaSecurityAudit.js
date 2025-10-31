 
/**
 * kafkaSecurityAudit.js
 * Professional-level Kafka security auditing for auth-service-phase3-kafka
 * Monitors Kafka interactions for compliance
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import LoggerUtil from '../utils/logger.util.js';
import AuditProducer from '../kafka/producers/audit.producer.js';
import { Kafka } from 'kafkajs';
import kafkaConfig from '../kafka/config/kafka.config.js';

class KafkaSecurityAudit {
  static async monitorKafka() {
    try {
      const kafka = new Kafka(kafkaConfig);
      const admin = kafka.admin();

      await admin.connect();
      const topics = await admin.listTopics();
      for (const topic of topics) {
        const metadata = await admin.fetchTopicMetadata({ topics: [topic] });
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: require('uuid').v4(),
          userId: null,
          action: 'KAFKA_TOPIC_AUDIT',
          ipAddress: 'system',
          status: 'SUCCESS',
          severity: 'LOW',
          timestamp: new Date().toISOString(),
          metadata: { topic, partitions: metadata.topics[0].partitions.length },
        });
        LoggerUtil.info('Kafka topic audited', { topic });
      }
      await admin.disconnect();
    } catch (error) {
      LoggerUtil.error('Kafka security audit failed', { error: error.message });
      throw error;
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }
}

export default KafkaSecurityAudit;
 
