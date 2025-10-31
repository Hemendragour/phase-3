 
/**
 * index.js
 * Professional-level route aggregator for auth-service-phase3-kafka
 * Combines all v1 routes and prepares for v2
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import express from 'express';
import authRoutes from './v1/auth.routes.js';
import mfaRoutes from './v1/mfa.routes.js';
import oauthRoutes from './v1/oauth.routes.js';
import tokenRoutes from './v1/token.routes.js';
import passwordRoutes from './v1/password.routes.js';
import userRoutes from './v1/user.routes.js';
import adminRoutes from './v1/admin.routes.js';
import analyticsRoutes from './v1/analytics.routes.js';
import healthRoutes from './v1/health.routes.js';
import LoggerUtil from '../utils/logger.util.js';

const router = express.Router();

// Mount v1 routes
router.use('/api/v1/auth', authRoutes);
router.use('/api/v1/mfa', mfaRoutes);
router.use('/api/v1/oauth', oauthRoutes);
router.use('/api/v1/token', tokenRoutes);
router.use('/api/v1/password', passwordRoutes);
router.use('/api/v1/user', userRoutes);
router.use('/api/v1/admin', adminRoutes);
router.use('/api/v1/analytics', analyticsRoutes);
router.use('/api/v1/health', healthRoutes);

// Placeholder for v2 routes
// router.use('/api/v2', v2Routes);

LoggerUtil.info('Routes initialized successfully');

export default router;
 
