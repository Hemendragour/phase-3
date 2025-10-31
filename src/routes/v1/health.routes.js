 
/**
 * health.routes.js
 * Professional-level health check routes for auth-service-phase3-kafka
 * Provides service health status
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import HealthController from '../../controllers/health.controller.js';
import SystemEmitter from '../../events/emitters/system.emitter.js';
import LoggerUtil from '../../utils/logger.util.js';

const router = express.Router();

/**
 * @route GET /api/v1/health
 * @desc Check service health
 * @access Public
 */
router.get('/', async (req, res, next) => {
  try {
    const health = await HealthController.checkHealth();

    await SystemEmitter.emitSystemEvent('SERVICE_HEALTH', { status: health.status });
    LoggerUtil.info('Health check performed', { status: health.status });

    res.status(200).json(health);
  } catch (error) {
    await SystemEmitter.emitSystemEvent('SYSTEM_ERROR', { error: error.message });
    LoggerUtil.error('Health check failed', { error: error.message });
    next(error);
  }
});

export default router;
 
