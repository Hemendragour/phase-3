 
/**
 * shardConfig.js
 * Professional-level MongoDB sharding configuration for auth-service-phase3-kafka
 * Configures 2-shard setup
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

const SHARD_CONFIG = {
  shards: [
    { id: 'shard1', host: process.env.SHARD1_HOST || 'shard1:27018' },
    { id: 'shard2', host: process.env.SHARD2_HOST || 'shard2:27019' },
  ],
  configServers: process.env.CONFIG_SERVERS || 'config1:27017,config2:27017,config3:27017',
  mongos: process.env.MONGOS_HOST || 'mongos:27017',
};

async function configureSharding() {
  try {
    const admin = mongoose.connection.db.admin();

    // Enable sharding on the database
    await admin.command({ enableSharding: 'auth-service' });
    LoggerUtil.info('Sharding enabled on database: auth-service');

    // Add shards
    for (const shard of SHARD_CONFIG.shards) {
      await admin.command({ addShard: shard.host, name: shard.id });
      LoggerUtil.info(`Shard added: ${shard.id}`, { host: shard.host });
    }

    LoggerUtil.info('Sharding configuration completed', { shards: SHARD_CONFIG.shards.length });
  } catch (error) {
    LoggerUtil.error('Sharding configuration failed', { error: error.message });
    throw error;
  }
}

export default configureSharding;
 
