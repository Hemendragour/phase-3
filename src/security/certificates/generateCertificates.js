 
/**
 * generateCertificates.js
 * Professional-level script to generate self-signed SSL certificates for auth-service-phase3-kafka
 * Used for development and testing environments
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import LoggerUtil from '../../utils/logger.util.js';
import AuditProducer from '../../kafka/producers/audit.producer.js';
import { v4 as uuidv4 } from 'uuid';

const CERT_DIR = path.join(__dirname);
const CERT_CONFIG = {
  key: 'server.key',
  cert: 'server.crt',
  ca: 'ca.crt',
  days: 365,
  commonName: process.env.CERT_CN || 'auth-service.xai.local',
  organization: 'xAI',
  country: 'US',
};

async function generateCertificates() {
  try {
    // Check if certificates already exist
    if (fs.existsSync(path.join(CERT_DIR, CERT_CONFIG.key)) && fs.existsSync(path.join(CERT_DIR, CERT_CONFIG.cert))) {
      LoggerUtil.info('Certificates already exist, skipping generation', { certDir: CERT_DIR });
      return;
    }

    // Generate CA key and certificate
    execSync(
      `openssl req -x509 -newkey rsa:4096 -nodes -keyout ${CERT_CONFIG.ca.replace('.crt', '.key')} -out ${CERT_CONFIG.ca} -days ${CERT_CONFIG.days} -subj "/C=${CERT_CONFIG.country}/O=${CERT_CONFIG.organization}/CN=CA"`,
      { stdio: 'inherit' }
    );

    // Generate server key
    execSync(`openssl genrsa -out ${CERT_CONFIG.key} 4096`, { stdio: 'inherit' });

    // Generate certificate signing request (CSR)
    execSync(
      `openssl req -new -key ${CERT_CONFIG.key} -out server.csr -subj "/C=${CERT_CONFIG.country}/O=${CERT_CONFIG.organization}/CN=${CERT_CONFIG.commonName}"`,
      { stdio: 'inherit' }
    );

    // Sign server certificate with CA
    execSync(
      `openssl x509 -req -in server.csr -CA ${CERT_CONFIG.ca} -CAkey ${CERT_CONFIG.ca.replace('.crt', '.key')} -CAcreateserial -out ${CERT_CONFIG.cert} -days ${CERT_CONFIG.days} -sha256`,
      { stdio: 'inherit' }
    );

    // Clean up CSR
    fs.unlinkSync('server.csr');

    // Log audit event
    await AuditProducer.connect();
    await AuditProducer.sendAuditEvent({
      eventId: uuidv4(),
      userId: null,
      action: 'CERTIFICATE_GENERATED',
      ipAddress: 'system',
      status: 'SUCCESS',
      severity: 'LOW',
      timestamp: new Date().toISOString(),
      metadata: { commonName: CERT_CONFIG.commonName, certDir: CERT_DIR },
    });

    LoggerUtil.info('Self-signed certificates generated successfully', { certDir: CERT_DIR });
  } catch (error) {
    LoggerUtil.error('Certificate generation failed', { error: error.message });
    throw error;
  } finally {
    await AuditProducer.disconnect().catch((err) =>
      LoggerUtil.error('Producer disconnect failed', { error: err.message })
    );
  }
}

if (require.main === module) {
  generateCertificates().catch((error) => {
    LoggerUtil.error('Script execution failed', { error: error.message });
    process.exit(1);
  });
}

export default generateCertificates;
 
