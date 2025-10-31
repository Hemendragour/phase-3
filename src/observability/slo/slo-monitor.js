 
/**
 * slo-monitor.js
 * Professional-level SLO monitor for auth-service-phase3-kafka
 * Evaluates SLO compliance using Prometheus queries
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import promClient from 'prom-client';
import yaml from 'js-yaml';
import fs from 'fs/promises';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

async function evaluateSLO(sloFile) {
  try {
    const sloContent = await fs.readFile(sloFile, 'utf8');
    const slo = yaml.load(sloContent);
    
    for (const objective of slo.slo.objectives) {
      const result = await promClient.query(objective.query); // Placeholder for Prometheus query
      const compliance = result >= objective.target;
      
      LoggerUtil.info('SLO evaluated', {
        slo: slo.slo.name,
        objective: objective.name,
        compliance,
        result,
        target: objective.target,
      });

      if (!compliance) {
        await AuditProducer.connect();
        await AuditProducer.sendAuditEvent({
          eventId: uuidv4(),
          userId: null,
          action: 'SLO_VIOLATION',
          ipAddress: 'system',
          status: 'ERROR',
          severity: 'HIGH',
          timestamp: new Date().toISOString(),
          metadata: { slo: slo.slo.name, objective: objective.name, result, target: objective.target },
        });
      }
    }
  } catch (error) {
    LoggerUtil.error('SLO evaluation failed', { sloFile, error: error.message });
    await AuditProducer.connect();
    await AuditProducer.sendAuditEvent({
      eventId: uuidv4(),
      userId: null,
      action: 'SLO_EVALUATION_FAILED',
      ipAddress: 'system',
      status: 'ERROR',
      severity: 'HIGH',
      timestamp: new Date().toISOString(),
      metadata: { sloFile, error: error.message },
    });
  } finally {
    await AuditProducer.disconnect().catch((err) =>
      LoggerUtil.error('Producer disconnect failed', { error: err.message })
    );
  }
}

async function initializeSLOMonitor() {
  try {
   const sloFiles = [
  'observability/slo/definitions/auth-slo.yaml',
  'observability/slo/definitions/api-slo.yaml',
  'observability/slo/definitions/kafka-slo.yaml',
];

    
    // Schedule periodic SLO evaluation
    setInterval(() => {
      sloFiles.forEach((file) => evaluateSLO(file));
    }, 3600000); // Evaluate hourly
    
    LoggerUtil.info('SLO monitor initialized', { sloFiles });
  } catch (error) {
    LoggerUtil.error('SLO monitor initialization failed', { error: error.message });
    throw error;
  }
}

export { evaluateSLO, initializeSLOMonitor };
 
