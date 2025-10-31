 
/**
 * correlation-id.js
 * Professional-level correlation ID management for auth-service-phase3-kafka
 * Generates and tracks request correlation IDs
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { v4 as uuidv4 } from 'uuid';
import { AsyncLocalStorage } from 'async_hooks';

const correlationIdStorage = new AsyncLocalStorage();

function generateCorrelationId() {
  return uuidv4();
}

function getCorrelationId() {
  return correlationIdStorage.getStore() || 'unknown';
}

function correlationIdMiddleware(req, res, next) {
  const correlationId = req.headers['x-correlation-id'] || generateCorrelationId();
  correlationIdStorage.run(correlationId, () => {
    res.setHeader('X-Correlation-Id', correlationId);
    next();
  });
}

export { generateCorrelationId, getCorrelationId, correlationIdMiddleware };
 
