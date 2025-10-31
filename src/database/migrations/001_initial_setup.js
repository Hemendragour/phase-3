 
/**
 * 001_initial_setup.js
 * Professional-level initial MongoDB schema migration for auth-service-phase3-kafka
 * Sets up users, sessions, and auditLogs collections
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';

const migration = {
  version: '001_initial_setup',
  description: 'Create initial collections for users, sessions, and auditLogs',

  async up() {
    try {
      const db = mongoose.connection.db;

      await db.createCollection('users');
      await db.createCollection('sessions');
      await db.createCollection('auditLogs');

      LoggerUtil.info('Migration 001_initial_setup applied successfully');
    } catch (error) {
      LoggerUtil.error('Migration 001_initial_setup failed', { error: error.message });
      throw error;
    }
  },

  async down() {
    try {
      const db = mongoose.connection.db;

      await db.dropCollection('users');
      await db.dropCollection('sessions');
      await db.dropCollection('auditLogs');

      LoggerUtil.info('Migration 001_initial_setup reverted successfully');
    } catch (error) {
      LoggerUtil.error('Migration 001_initial_setup revert failed', { error: error.message });
      throw error;
    }
  },
};

export default migration;
