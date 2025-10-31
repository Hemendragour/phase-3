 
// /**
//  * schemas/index.js
//  * Professional-level schema registry setup for auth-service-phase3-kafka
//  * Manages Avro schema registration
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import { SchemaRegistry } from '@kafkajs/confluent-schema-registry';
// import LoggerUtil from '../../utils/logger.util.js';

// const registry = new SchemaRegistry({
//   host: process.env.SCHEMA_REGISTRY_URL || 'http://schema-registry:8081',
//   auth: {
//     username: process.env.SCHEMA_REGISTRY_USERNAME,
//     password: process.env.SCHEMA_REGISTRY_PASSWORD,
//   },
// });

// const schemas = {
//   'auth-event': require('./avro/auth-event.avsc'),
//   'user-event': require('./avro/user-event.avsc'),
//   'audit-event': require('./avro/audit-event.avsc'),
// };

// const registerSchemas = async () => {
//   try {
//     for (const [name, schema] of Object.entries(schemas)) {
//       await registry.register({
//         type: 'AVRO',
//         schema: JSON.stringify(schema),
//         subject: `${name}-value`,
//       });
//       LoggerUtil.info(`Schema registered: ${name}`);
//     }
//   } catch (error) {
//     LoggerUtil.error('Schema registration failed', { error: error.message });
//     throw error;
//   }
// };

// export { registry, registerSchemas };
 

/**
 * schemas/index.js
 * Professional-level schema registry setup for auth-service-phase3-kafka
 * Manages Avro schema registration
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { SchemaRegistry } from '@kafkajs/confluent-schema-registry';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import LoggerUtil from '../../utils/logger.util.js';

// Get current directory in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const registry = new SchemaRegistry({
  host: process.env.SCHEMA_REGISTRY_URL || 'http://schema-registry:8081',
  auth: {
    username: process.env.SCHEMA_REGISTRY_USERNAME,
    password: process.env.SCHEMA_REGISTRY_PASSWORD,
  },
});

// Load Avro schemas
const loadSchema = (filename) => {
  try {
    const schemaPath = join(__dirname, 'avro', filename);
    const schemaContent = readFileSync(schemaPath, 'utf8');
    return JSON.parse(schemaContent);
  } catch (error) {
    LoggerUtil.error(`Failed to load schema: ${filename}`, { error: error.message });
    throw error;
  }
};

const schemas = {
  'auth-event': loadSchema('auth-event.avsc'),
  'user-event': loadSchema('user-event.avsc'),
  'audit-event': loadSchema('audit-event.avsc'),
};

const registerSchemas = async () => {
  try {
    for (const [name, schema] of Object.entries(schemas)) {
      await registry.register({
        type: 'AVRO',
        schema: JSON.stringify(schema),
        subject: `${name}-value`,
      });
      LoggerUtil.info(`Schema registered: ${name}`);
    }
  } catch (error) {
    LoggerUtil.error('Schema registration failed', { error: error.message });
    throw error;
  }
};

export { registry, registerSchemas };
