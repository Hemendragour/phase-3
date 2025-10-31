 
/**
 * auditIndexes.js
 * Professional-level index creation for auditLogs collection in auth-service-phase3-kafka
 * Optimizes queries for audit logs
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

async function createAuditIndexes() {
  try {
    const auditLogs = mongoose.connection.collection('auditLogs');

    await auditLogs.createIndexes([
      { key: { userId: 1, timestamp: -1 }, name: 'userId_timestamp_desc' },
      { key: { action: 1 }, name: 'action_asc' },
      { key: { timestamp: 1 }, name: 'timestamp_ttl', expireAfterSeconds: 90 * 24 * 60 * 60 }, // 90 days
    ]);

    LoggerUtil.info('Audit indexes created successfully');
  } catch (error) {
    LoggerUtil.error('Audit indexes creation failed', { error: error.message });
    throw error;
  }
}

export default createAuditIndexes;
 
