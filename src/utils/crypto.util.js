 
/**
 * crypto.util.js
 * Professional-level cryptographic utilities for auth-service-phase3-kafka
 * Provides secure hashing, encryption, and key generation
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import crypto from 'crypto';
import logger from './logger.util.js';
import { AuditLog } from '../models/index.js';
import cryptoConfig from '../config/security/crypto.config.js';

class CryptoUtil {
  // Generate secure hash
  static generateHash(data, algorithm = 'sha256') {
    try {
      if (!data) throw new Error('Data is required for hashing');
      return crypto.createHash(algorithm).update(data).digest('hex');
    } catch (error) {
      logger.error('Hash generation failed', { error: error.message, algorithm });
      throw error;
    }
  }

  // Generate HMAC
  static generateHMAC(data, secret = cryptoConfig.hmacSecret) {
    try {
      if (!data || !secret) throw new Error('Data and secret are required for HMAC');
      return crypto.createHmac('sha256', secret).update(data).digest('hex');
    } catch (error) {
      logger.error('HMAC generation failed', { error: error.message });
      throw error;
    }
  }

  // Encrypt data with AES-256-CBC
  static encryptData(data, key = cryptoConfig.encryptionKey, iv = cryptoConfig.encryptionIV) {
    try {
      if (!data || !key || !iv) throw new Error('Data, key, and IV are required for encryption');
      const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(key, 'hex'), Buffer.from(iv, 'hex'));
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');
      return encrypted;
    } catch (error) {
      logger.error('Data encryption failed', { error: error.message });
      throw error;
    }
  }

  // Decrypt data with AES-256-CBC
  static decryptData(encryptedData, key = cryptoConfig.encryptionKey, iv = cryptoConfig.encryptionIV) {
    try {
      if (!encryptedData || !key || !iv) throw new Error('Encrypted data, key, and IV are required for decryption');
      const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(key, 'hex'), Buffer.from(iv, 'hex'));
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return decrypted;
    } catch (error) {
      logger.error('Data decryption failed', { error: error.message });
      throw error;
    }
  }

  // Generate random secure token
  static generateRandomToken(bytes = 32) {
    try {
      return crypto.randomBytes(bytes).toString('hex');
    } catch (error) {
      logger.error('Random token generation failed', { error: error.message });
      throw error;
    }
  }

  // Generate key pair for encryption
  static async generateKeyPair(userId, ipAddress) {
    try {
      const key = crypto.randomBytes(32).toString('hex'); // 256-bit key
      const iv = crypto.randomBytes(16).toString('hex'); // 128-bit IV
      const keyId = this.generateRandomToken(8);

      await AuditLog.logAction({
        userId,
        action: 'CRYPTO_KEY_GENERATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { keyId, keyLength: 256 },
      });

      return { keyId, key, iv };
    } catch (error) {
      logger.error('Key pair generation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Verify data integrity with HMAC
  static verifyHMAC(data, hmac, secret = cryptoConfig.hmacSecret) {
    try {
      const computedHmac = this.generateHMAC(data, secret);
      return crypto.timingSafeEqual(Buffer.from(hmac, 'hex'), Buffer.from(computedHmac, 'hex'));
    } catch (error) {
      logger.error('HMAC verification failed', { error: error.message });
      return false;
    }
  }
}

export default CryptoUtil;
 