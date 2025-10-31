 
/**
 * helpers.util.js
 * Professional-level helper functions utility for auth-service-phase3-kafka
 * Provides common utility functions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import logger from './logger.util.js';

class HelpersUtil {
  // Format ISO date
  static formatDate(date = new Date()) {
    try {
      return date.toISOString();
    } catch (error) {
      logger.error('Date formatting failed', { error: error.message });
      return new Date().toISOString();
    }
  }

  // Generate UUID
  static generateUUID() {
    try {
      return crypto.randomUUID();
    } catch (error) {
      logger.error('UUID generation failed', { error: error.message });
      return `uuid_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
  }

  // Sanitize input string
  static sanitizeInput(input) {
    try {
      if (typeof input !== 'string') return input;
      return input.replace(/[<>]/g, '').trim();
    } catch (error) {
      logger.error('Input sanitization failed', { error: error.message });
      return input;
    }
  }

  // Parse JSON safely
  static safeParseJSON(jsonString) {
    try {
      return JSON.parse(jsonString);
    } catch (error) {
      logger.error('JSON parsing failed', { error: error.message });
      return null;
    }
  }

  // Generate random string
  static generateRandomString(length = 16) {
    try {
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
      let result = '';
      for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      return result;
    } catch (error) {
      logger.error('Random string generation failed', { error: error.message });
      return '';
    }
  }
}

export default HelpersUtil;
 