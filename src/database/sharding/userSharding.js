 
/**
 * userSharding.js
 * Professional-level sharding configuration for users collection in auth-service-phase3-kafka
 * Distributes users across shards
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

async function shardUsersCollection() {
  try {
    const admin = mongoose.connection.db.admin();

    // Shard the users collection on userId (hashed)
    await admin.command({
      shardCollection: 'auth-service.users',
      key: { userId: 'hashed' },
    });

    LoggerUtil.info('Users collection sharded successfully', { shardKey: 'userId' });
  } catch (error) {
    LoggerUtil.error('Users collection sharding failed', { error: error.message });
    throw error;
  }
}

export default shardUsersCollection;
 
