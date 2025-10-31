 
/**
 * userIndexes.js
 * Professional-level index creation for users collection in auth-service-phase3-kafka
 * Optimizes queries for users
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

async function createUserIndexes() {
  try {
    const users = mongoose.connection.collection('users');

    await users.createIndexes([
      { key: { userId: 'hashed' }, name: 'userId_hashed' },
      { key: { email: 1 }, name: 'email_unique', unique: true },
      { key: { createdAt: -1 }, name: 'createdAt_desc' },
    ]);

    LoggerUtil.info('User indexes created successfully');
  } catch (error) {
    LoggerUtil.error('User indexes creation failed', { error: error.message });
    throw error;
  }
}

export default createUserIndexes;
 
