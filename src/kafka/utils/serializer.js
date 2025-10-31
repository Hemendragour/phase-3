 
/**
 * serializer.js
 * Professional-level Kafka message serializer for auth-service-phase3-kafka
 * Handles Avro serialization/deserialization
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import { registry } from '../schemas/index.js';
import LoggerUtil from '../../utils/logger.util.js';

class Serializer {
  constructor(schemaName) {
    this.schemaName = schemaName;
  }

  async serialize(data) {
    try {
      const encoded = await registry.encode({
        subject: `${this.schemaName}-value`,
        data,
      });
      LoggerUtil.info(`Message serialized for schema: ${this.schemaName}`);
      return encoded;
    } catch (error) {
      LoggerUtil.error(`Serialization failed for schema: ${this.schemaName}`, { error: error.message });
      throw error;
    }
  }

  async deserialize(data) {
    try {
      const decoded = await registry.decode(data);
      LoggerUtil.info(`Message deserialized for schema: ${this.schemaName}`);
      return decoded;
    } catch (error) {
      LoggerUtil.error(`Deserialization failed for schema: ${this.schemaName}`, { error: error.message });
      throw error;
    }
  }
}

export default Serializer;
 
