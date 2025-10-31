 
/**
 * 003_add_kafka.js
 * Professional-level Kafka integration migration for auth-service-phase3-kafka
 * Adds schema for tracking Kafka event offsets
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

const migration = {
  version: '003_add_kafka',
  description: 'Create kafkaOffsets collection for tracking event offsets',

  async up() {
    try {
      const db = mongoose.connection.db;

      await db.createCollection('kafkaOffsets');
      await db.collection('kafkaOffsets').createIndex({ topic: 1, partition: 1 }, { unique: true });

      LoggerUtil.info('Migration 003_add_kafka applied successfully');
    } catch (error) {
      LoggerUtil.error('Migration 003_add_kafka failed', { error: error.message });
      throw error;
    }
  },

  async down() {
    try {
      const db = mongoose.connection.db;

      await db.dropCollection('kafkaOffsets');

      LoggerUtil.info('Migration 003_add_kafka reverted successfully');
    } catch (error) {
      LoggerUtil.error('Migration 003_add_kafka revert failed', { error: error.message });
      throw error;
    }
  },
};

export default migration;
 
