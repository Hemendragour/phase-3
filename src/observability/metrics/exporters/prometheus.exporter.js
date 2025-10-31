 
/**
 * prometheus.exporter.js
 * Professional-level Prometheus exporter for auth-service-phase3-kafka
 * Exposes metrics endpoint for Prometheus scraping
 * Compliant with NIST 800-63B and OWASP guidelines
 */

/**
 * prometheus.exporter.js
 * Prometheus metrics exporter for auth-service-phase3-kafka
 * Provides /metrics endpoint for Prometheus scraping
 */

// import promClient from 'prom-client';
// import express from 'express';
// import LoggerUtil from '../../../utils/logger.util.js';
// import AuditProducer from '../../../kafka/producers/audit.producer.js';
// import { v4 as uuidv4 } from 'uuid';

// // Initialize logger instance
// const logger = new LoggerUtil();

// const router = express.Router();

// router.get('/metrics', async (req, res) => {
//   try {
//     res.set('Content-Type', promClient.register.contentType);
//     const metrics = await promClient.register.metrics();
//     res.end(metrics);
    
//     logger.info('Prometheus metrics scraped', {
//       ip: req.ip,
//       userAgent: req.get('user-agent')
//     });
//   } catch (error) {
//     logger.error('Prometheus metrics scrape failed', { 
//       error: error.message,
//       stack: error.stack 
//     });
    
//     // Try to send audit event, but don't let it block the response
//     try {
//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'PROMETHEUS_SCRAPE_FAILED',
//         ipAddress: req.ip || 'unknown',
//         status: 'ERROR',
//         severity: 'HIGH',
//         timestamp: new Date().toISOString(),
//         metadata: { 
//           error: error.message,
//           userAgent: req.get('user-agent')
//         },
//       });
//       await AuditProducer.disconnect();
//     } catch (auditError) {
//       logger.error('Failed to send audit event for metrics scrape failure', { 
//         error: auditError.message 
//       });
//     }
    
//     res.status(500).json({
//       error: 'Failed to retrieve metrics',
//       message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message
//     });
//   }
// });

// // Health check endpoint for Prometheus
// router.get('/metrics/health', (req, res) => {
//   res.status(200).json({ 
//     status: 'healthy',
//     timestamp: new Date().toISOString()
//   });
// });

// async function initializePrometheusExporter() {
//   try {
//     // Verify that metrics registry is working
//     const testMetrics = await promClient.register.metrics();
//     if (!testMetrics) {
//       throw new Error('Prometheus registry returned empty metrics');
//     }
    
//     logger.info('Prometheus exporter initialized', { 
//       endpoint: '/metrics',
//       metricsCount: promClient.register._metrics.size
//     });
    
//     // Send initialization audit event
//     try {
//       await AuditProducer.connect();
//       await AuditProducer.sendAuditEvent({
//         eventId: uuidv4(),
//         userId: null,
//         action: 'PROMETHEUS_EXPORTER_INITIALIZED',
//         ipAddress: 'system',
//         status: 'SUCCESS',
//         severity: 'LOW',
//         timestamp: new Date().toISOString(),
//         metadata: { 
//           endpoint: '/metrics',
//           metricsCount: promClient.register._metrics.size
//         },
//       });
//       await AuditProducer.disconnect();
//     } catch (auditError) {
//       logger.warn('Failed to send audit event for Prometheus initialization', { 
//         error: auditError.message 
//       });
//     }
    
//   } catch (error) {
//     logger.error('Prometheus exporter initialization failed', { 
//       error: error.message,
//       stack: error.stack 
//     });
//     throw error;
//   }
// }

// // Function to add custom labels to all metrics
// function addGlobalLabels(labels) {
//   promClient.register.setDefaultLabels(labels);
// }

// // Function to reset all metrics (useful for testing)
// function resetMetrics() {
//   promClient.register.clear();
// }

// export { 
//   router as prometheusRouter, 
//   initializePrometheusExporter,
//   addGlobalLabels,
//   resetMetrics,
//   promClient
// };



import promClient from 'prom-client';
import express from 'express';
import LoggerUtil from '../../../utils/logger.util.js';
import AuditProducer from '../../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

// Initialize logger instance - Check if it needs to be called differently
const logger = LoggerUtil.getInstance ? LoggerUtil.getInstance() : new LoggerUtil();

const router = express.Router();

router.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', promClient.register.contentType);
    const metrics = await promClient.register.metrics();
    res.end(metrics);
    
    // Use the correct logger method
    if (logger.info) {
      logger.info('Prometheus metrics scraped', {
        ip: req.ip,
        userAgent: req.get('user-agent')
      });
    } else if (logger.log) {
      logger.log('info', 'Prometheus metrics scraped', {
        ip: req.ip,
        userAgent: req.get('user-agent')
      });
    }
  } catch (error) {
    // Fix: Use the correct error logging method
    const logError = (msg, data) => {
      if (logger.error) {
        logger.error(msg, data);
      } else if (logger.log) {
        logger.log('error', msg, data);
      } else {
        console.error(msg, data);
      }
    };
    
    logError('Prometheus metrics scrape failed', { 
      error: error.message,
      stack: error.stack 
    });
    
    // Try to send audit event, but don't let it block the response
    try {
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'PROMETHEUS_SCRAPE_FAILED',
        ipAddress: req.ip || 'unknown',
        status: 'ERROR',
        severity: 'HIGH',
        timestamp: new Date().toISOString(),
        metadata: { 
          error: error.message,
          userAgent: req.get('user-agent')
        },
      });
      await AuditProducer.disconnect();
    } catch (auditError) {
      logError('Failed to send audit event for metrics scrape failure', { 
        error: auditError.message 
      });
    }
    
    res.status(500).json({
      error: 'Failed to retrieve metrics',
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message
    });
  }
});

// Health check endpoint for Prometheus
router.get('/metrics/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy',
    timestamp: new Date().toISOString()
  });
});

async function initializePrometheusExporter() {
  try {
    // Verify that metrics registry is working
    const testMetrics = await promClient.register.metrics();
    if (!testMetrics) {
      throw new Error('Prometheus registry returned empty metrics');
    }
    
    // Use the correct logger method
    if (logger.info) {
      logger.info('Prometheus exporter initialized', { 
        endpoint: '/metrics',
        metricsCount: promClient.register._metrics.size
      });
    } else if (logger.log) {
      logger.log('info', 'Prometheus exporter initialized', { 
        endpoint: '/metrics',
        metricsCount: promClient.register._metrics.size
      });
    }
    
    // Send initialization audit event
    try {
      await AuditProducer.connect();
      await AuditProducer.sendAuditEvent({
        eventId: uuidv4(),
        userId: null,
        action: 'PROMETHEUS_EXPORTER_INITIALIZED',
        ipAddress: 'system',
        status: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString(),
        metadata: { 
          endpoint: '/metrics',
          metricsCount: promClient.register._metrics.size
        },
      });
      await AuditProducer.disconnect();
    } catch (auditError) {
      if (logger.warn) {
        logger.warn('Failed to send audit event for Prometheus initialization', { 
          error: auditError.message 
        });
      } else if (logger.log) {
        logger.log('warn', 'Failed to send audit event for Prometheus initialization', { 
          error: auditError.message 
        });
      }
    }
    
  } catch (error) {
    // This is line 117 - Fix the error logging
    if (logger.error) {
      logger.error('Prometheus exporter initialization failed', { 
        error: error.message,
        stack: error.stack 
      });
    } else if (logger.log) {
      logger.log('error', 'Prometheus exporter initialization failed', { 
        error: error.message,
        stack: error.stack 
      });
    } else {
      console.error('Prometheus exporter initialization failed', { 
        error: error.message,
        stack: error.stack 
      });
    }
    throw error;
  }
}

// Function to add custom labels to all metrics
function addGlobalLabels(labels) {
  promClient.register.setDefaultLabels(labels);
}

// Function to reset all metrics (useful for testing)
function resetMetrics() {
  promClient.register.clear();
}

export { 
  router as prometheusRouter, 
  initializePrometheusExporter,
  addGlobalLabels,
  resetMetrics,
  promClient
};