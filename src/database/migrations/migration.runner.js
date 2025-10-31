 
/**
 * migration.runner.js
 * Professional-level migration runner for auth-service-phase3-kafka
 * Executes all MongoDB migrations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';
import initialSetup from './001_initial_setup.js';
import addSharding from './002_add_sharding.js';
import addKafka from './003_add_kafka.js';

const migrations = [initialSetup, addSharding, addKafka];

async function runMigrations() {
  try {
    const db = mongoose.connection.db;
    await db.createCollection('migrations');

    for (const migration of migrations) {
      const existing = await db.collection('migrations').findOne({ version: migration.version });
      if (!existing) {
        await migration.up();
        await db.collection('migrations').insertOne({
          version: migration.version,
          appliedAt: new Date(),
          description: migration.description,
        });
        LoggerUtil.info(`Migration ${migration.version} applied`);
      } else {
        LoggerUtil.info(`Migration ${migration.version} already applied`);
      }
    }

    LoggerUtil.info('All migrations completed successfully');
  } catch (error) {
    LoggerUtil.error('Migration run failed', { error: error.message });
    throw error;
  }
}

async function revertMigration(version) {
  try {
    const migration = migrations.find((m) => m.version === version);
    if (!migration) {
      throw new Error(`Migration ${version} not found`);
    }

    await migration.down();
    await mongoose.connection.db.collection('migrations').deleteOne({ version });
    LoggerUtil.info(`Migration ${version} reverted successfully`);
  } catch (error) {
    LoggerUtil.error(`Migration ${version} revert failed`, { error: error.message });
    throw error;
  }
}

export { runMigrations, revertMigration };
 
