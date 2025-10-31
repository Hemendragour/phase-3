 
/**
 * cleanupWorker.js
 * Professional-level legacy queue-based cleanup worker for auth-service-phase3-kafka
 * Cleans up expired data from MongoDB
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import Queue from 'bull';
import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const cleanupQueue = new Queue('cleanup-queue', {
redis: { host: process.env.REDIS_HOST || '127.0.0.1', port: process.env.REDIS_PORT || 7001, password: process.env.REDIS_PASSWORD },});

class CleanupWorker {
  static async start() {
    try {
      cleanupQueue.process(async (job) => {
        const { collection, ttlDays } = job.data;
        const cutoff = new Date(Date.now() - ttlDays * 24 * 60 * 60 * 1000);
        await mongoose.connection.collection(collection).deleteMany({
          timestamp: { $lt: cutoff.toISOString() },
        });
        LoggerUtil.info('Legacy cleanup job processed', { jobId: job.id, collection });
      });

      cleanupQueue.on('completed', async (job) => {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: null,
          action: 'LEGACY_CLEANUP_PROCESSED',
          ipAddress: 'system',
          status: 'SUCCESS',
          severity: 'LOW',
          timestamp: new Date().toISOString(),
          metadata: { jobId: job.id, collection: job.data.collection },
        });
      });

      cleanupQueue.on('failed', async (job, error) => {
        LoggerUtil.error('Legacy cleanup job failed', { jobId: job.id, error: error.message });
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: null,
          action: 'LEGACY_CLEANUP_FAILED',
          ipAddress: 'system',
          status: 'ERROR',
          severity: 'HIGH',
          timestamp: new Date().toISOString(),
          metadata: { jobId: job.id, error: error.message },
        });
      });

      // Schedule periodic cleanup
      await cleanupQueue.add(
        { collection: 'auditLogs', ttlDays: 90 },
        { repeat: { cron: '0 0 * * *' } } // Daily at midnight
      );

      LoggerUtil.info('Legacy cleanup worker started');
    } catch (error) {
      LoggerUtil.error('Legacy cleanup worker startup failed', { error: error.message });
      throw error;
    } finally {
      await AuditProducer.disconnect().catch((err) =>
        LoggerUtil.error('Producer disconnect failed', { error: err.message })
      );
    }
  }

  static async stop() {
    try {
      await cleanupQueue.close();
      LoggerUtil.info('Legacy cleanup worker stopped');
    } catch (error) {
      LoggerUtil.error('Legacy cleanup worker shutdown failed', { error: error.message });
      throw error;
    }
  }
}

export default CleanupWorker;
 