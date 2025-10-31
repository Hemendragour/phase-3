 
/**
 * partitioner.js
 * Professional-level Kafka custom partitioner for auth-service-phase3-kafka
 * Implements custom partitioning logic
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { Partitioner } from 'kafkajs';
import LoggerUtil from '../../utils/logger.util.js';

class CustomPartitioner extends Partitioner {
  partition({ topic, partitionMetadata, message }) {
    try {
      const partitionCount = partitionMetadata.length;
      const key = message.key ? message.key.toString() : null;
      if (!key) {
        // Random partitioning if no key
        const randomPartition = Math.floor(Math.random() * partitionCount);
        LoggerUtil.info('Assigned random partition', { topic, partition: randomPartition });
        return randomPartition;
      }

      // Hash-based partitioning using userId or other key
      const hash = key.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const partition = hash % partitionCount;
      LoggerUtil.info('Assigned hash-based partition', { topic, key, partition });
      return partition;
    } catch (error) {
      LoggerUtil.error('Partitioning failed', { topic, error: error.message });
      throw error;
    }
  }
}

export default new CustomPartitioner();
 
