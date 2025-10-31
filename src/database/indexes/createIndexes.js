 
/**
 * createIndexes.js
 * Professional-level index creation runner for auth-service-phase3-kafka
 * Executes all index creation scripts
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import createUserIndexes from './userIndexes.js';
import createSessionIndexes from './sessionIndexes.js';
import createAuditIndexes from './auditIndexes.js';
import LoggerUtil from '../../utils/logger.util.js';

async function createAllIndexes() {
  try {
    await Promise.all([
      createUserIndexes(),
      createSessionIndexes(),
      createAuditIndexes(),
    ]);
    LoggerUtil.info('All indexes created successfully');
  } catch (error) {
    LoggerUtil.error('Index creation failed', { error: error.message });
    throw error;
  }
}

export default createAllIndexes;
