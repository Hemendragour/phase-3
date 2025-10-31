 
/**
 * sessionSharding.js
 * Professional-level sharding configuration for sessions collection in auth-service-phase3-kafka
 * Distributes sessions across shards
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

async function shardSessionsCollection() {
  try {
    const admin = mongoose.connection.db.admin();

    // Shard the sessions collection on sessionId (hashed)
    await admin.command({
      shardCollection: 'auth-service.sessions',
      key: { sessionId: 'hashed' },
    });

    LoggerUtil.info('Sessions collection sharded successfully', { shardKey: 'sessionId' });
  } catch (error) {
    LoggerUtil.error('Sessions collection sharding failed', { error: error.message });
    throw error;
  }
}

export default shardSessionsCollection;
 
