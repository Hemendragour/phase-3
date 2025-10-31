 
/**
 * schema-registry.js
 * Professional-level schema registry configuration for auth-service-phase3-kafka
 * Configures Confluent Schema Registry client
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { SchemaRegistry } from '@kafkajs/confluent-schema-registry';
import LoggerUtil from '../../utils/logger.util.js';

const schemaRegistry = new SchemaRegistry({
  host: process.env.SCHEMA_REGISTRY_URL || 'http://schema-registry:8081',
  auth: {
    username: process.env.SCHEMA_REGISTRY_USERNAME,
    password: process.env.SCHEMA_REGISTRY_PASSWORD,
  },
  retry: {
    retries: 5,
    initialRetryTime: 100,
  },
});

export default schemaRegistry;
 
