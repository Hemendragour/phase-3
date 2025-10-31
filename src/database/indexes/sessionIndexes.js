 
/**
 * sessionIndexes.js
 * Professional-level index creation for sessions collection in auth-service-phase3-kafka
 * Optimizes queries for sessions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

async function createSessionIndexes() {
  try {
    const sessions = mongoose.connection.collection('sessions');

    await sessions.createIndexes([
      { key: { sessionId: 'hashed' }, name: 'sessionId_hashed' },
      { key: { userId: 1 }, name: 'userId_asc' },
      { key: { expiresAt: 1 }, name: 'expiresAt_ttl', expireAfterSeconds: 0 },
    ]);

    LoggerUtil.info('Session indexes created successfully');
  } catch (error) {
    LoggerUtil.error('Session indexes creation failed', { error: error.message });
    throw error;
  }
}

export default createSessionIndexes;
 
