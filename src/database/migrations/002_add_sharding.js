 
/**
 * 002_add_sharding.js
 * Professional-level sharding migration for auth-service-phase3-kafka
 * Enables sharding for users and sessions collections
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import configureSharding from '../sharding/shardConfig.js';
import shardUsersCollection from '../sharding/userSharding.js';
import shardSessionsCollection from '../sharding/sessionSharding.js';
import LoggerUtil from '../../utils/logger.util.js';

const migration = {
  version: '002_add_sharding',
  description: 'Enable sharding for users and sessions collections',

  async up() {
    try {
      await configureSharding();
      await shardUsersCollection();
      await shardSessionsCollection();

      LoggerUtil.info('Migration 002_add_sharding applied successfully');
    } catch (error) {
      LoggerUtil.error('Migration 002_add_sharding failed', { error: error.message });
      throw error;
    }
  },

  async down() {
    try {
      // Note: Reverting sharding requires manual intervention (data migration)
      LoggerUtil.warn('Reverting sharding is not supported in this migration');
    } catch (error) {
      LoggerUtil.error('Migration 002_add_sharding revert failed', { error: error.message });
      throw error;
    }
  },
};

export default migration;
 
