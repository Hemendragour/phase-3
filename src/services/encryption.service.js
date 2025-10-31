
// /**
//  * encryption.service.js
//  * Professional-level encryption service for auth-service-phase3-kafka
//  * Handles password hashing, data encryption, and key management
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import bcrypt from 'bcrypt';
// import crypto from 'crypto';
// // import Redis from 'ioredis';
// // import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { AuditLog, PasswordHistory } from '../models/index.js';
// import encryptionConfig from '../config/security/encryption.config.js';

// // Redis client
// // const redisClient = new Redis(redisConfig.clusterNodes, {
// //   redisOptions: {
// //     password: redisConfig.password,
// //     maxRetriesPerRequest: 10,
// //     retryStrategy: (times) => {
// //       const delay = Math.min(times * 100, 3000);
// //       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
// //       if (times > 10) {
// //         logger.error('Redis retry time exhausted');
// //         return null;
// //       }
// //       return delay;
// //     },
// //   },
// // });

// class EncryptionService {
//   // Hash password
//   static async hashPassword(password, userId, ipAddress) {
//     try {
//       if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
//         throw new Error('Password must be at least 8 characters with uppercase and numbers');
//       }

//       const hashedPassword = await bcrypt.hash(password, encryptionConfig.bcryptRounds);

//       await PasswordHistory.addPassword(userId, hashedPassword, {
//         changeReason: 'USER_INITIATED',
//         changeLocation: { ipAddress },
//       });

//       await AuditLog.logAction({
//         userId,
//         action: 'PASSWORD_HASHED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { algorithm: 'bcrypt', rounds: encryptionConfig.bcryptRounds },
//       });

//       userEmitter.emit('password:hashed', {
//         userId,
//         timestamp: new Date(),
//       });

//       return hashedPassword;
//     } catch (error) {
//       logger.error('Password hashing failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Verify password
//   static async verifyPassword(password, hashedPassword, userId, ipAddress) {
//     try {
//       const isValid = await bcrypt.compare(password, hashedPassword);
//       if (!isValid) {
//         await AuditLog.logAction({
//           userId,
//           action: 'PASSWORD_VERIFICATION_FAILED',
//           ipAddress,
//           status: 'FAILED',
//           severity: 'MEDIUM',
//           metadata: { algorithm: 'bcrypt' },
//         });
//         throw new Error('Invalid password');
//       }

//       await AuditLog.logAction({
//         userId,
//         action: 'PASSWORD_VERIFIED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { algorithm: 'bcrypt' },
//       });

//       return isValid;
//     } catch (error) {
//       logger.error('Password verification failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Encrypt data
//   static async encryptData(data, userId, ipAddress, keyId = 'default') {
//     try {
//       const { key, iv } = await this.getEncryptionKey(keyId);
//       const cipher = crypto.createCipheriv(
//         encryptionConfig.algorithm,
//         Buffer.from(key, 'hex'),
//         Buffer.from(iv, 'hex')
//       );
//       let encrypted = cipher.update(data, 'utf8', 'hex');
//       encrypted += cipher.final('hex');

//       await AuditLog.logAction({
//         userId,
//         action: 'DATA_ENCRYPTED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { algorithm: encryptionConfig.algorithm, keyId },
//       });

//       userEmitter.emit('data:encrypted', {
//         userId,
//         keyId,
//         timestamp: new Date(),
//       });

//       return encrypted;
//     } catch (error) {
//       logger.error('Data encryption failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Decrypt data
//   static async decryptData(encryptedData, userId, ipAddress, keyId = 'default') {
//     try {
//       const { key, iv } = await this.getEncryptionKey(keyId);
//       const decipher = crypto.createDecipheriv(
//         encryptionConfig.algorithm,
//         Buffer.from(key, 'hex'),
//         Buffer.from(iv, 'hex')
//       );
//       let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
//       decrypted += decipher.final('utf8');

//       await AuditLog.logAction({
//         userId,
//         action: 'DATA_DECRYPTED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { algorithm: encryptionConfig.algorithm, keyId },
//       });

//       userEmitter.emit('data:decrypted', {
//         userId,
//         keyId,
//         timestamp: new Date(),
//       });

//       return decrypted;
//     } catch (error) {
//       logger.error('Data decryption failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Generate encryption key
//   static async generateEncryptionKey(userId, ipAddress) {
//     try {
//       const key = crypto.randomBytes(32).toString('hex');
//       const iv = crypto.randomBytes(16).toString('hex');
//       const keyId = crypto.randomBytes(8).toString('hex');

//       await redisClient.set(`encryption_key:${keyId}`, JSON.stringify({ key, iv }), 'EX', 30 * 24 * 60 * 60); // 30 days

//       await AuditLog.logAction({
//         userId,
//         action: 'ENCRYPTION_KEY_GENERATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'HIGH',
//         metadata: { keyId, keyLength: 256 },
//       });

//       userEmitter.emit('key:generated', {
//         userId,
//         keyId,
//         timestamp: new Date(),
//       });

//       return { keyId, key, iv };
//     } catch (error) {
//       logger.error('Encryption key generation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Get encryption key from Redis
//   static async getEncryptionKey(keyId) {
//     try {
//       const cached = await redisClient.get(`encryption_key:${keyId}`);
//       if (cached) return JSON.parse(cached);

//       // Fallback to default key (from config)
//       return {
//         key: encryptionConfig.key,
//         iv: encryptionConfig.iv,
//       };
//     } catch (error) {
//       logger.error('Encryption key retrieval failed', { error: error.message, keyId });
//       throw error;
//     }
//   }

//   // Rotate encryption key
//   static async rotateEncryptionKey(userId, oldKeyId, ipAddress) {
//     try {
//       const newKey = await this.generateEncryptionKey(userId, ipAddress);
//       await redisClient.del(`encryption_key:${oldKeyId}`);

//       await AuditLog.logAction({
//         userId,
//         action: 'ENCRYPTION_KEY_ROTATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'HIGH',
//         metadata: { oldKeyId, newKeyId: newKey.keyId },
//       });

//       userEmitter.emit('key:rotated', {
//         userId,
//         oldKeyId,
//         newKeyId: newKey.keyId,
//         timestamp: new Date(),
//       });

//       return { keyId: newKey.keyId };
//     } catch (error) {
//       logger.error('Encryption key rotation failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default EncryptionService;




/**
 * encryption.service.js
 * Professional-level encryption service for auth-service-phase3-kafka
 * Handles password hashing, data encryption, and key management
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import bcrypt from 'bcrypt';
import crypto from 'crypto';
import userEmitter from '../events/emitters/user.emitter.js';
import logger from '../utils/logger.util.js';
import { AuditLog, PasswordHistory } from '../models/index.js';
import encryptionConfig from '../config/security/encryption.config.js';

class EncryptionService {
  // Hash password
  static async hashPassword(password, userId, ipAddress) {
    try {
      if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        throw new Error('Password must be at least 8 characters with uppercase and numbers');
      }

      const hashedPassword = await bcrypt.hash(password, encryptionConfig.bcryptRounds);

      await PasswordHistory.addPassword(userId, hashedPassword, {
        changeReason: 'USER_INITIATED',
        changeLocation: { ipAddress },
      });

      await AuditLog.logAction({
        userId,
        action: 'PASSWORD_HASHED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { algorithm: 'bcrypt', rounds: encryptionConfig.bcryptRounds },
      });

      userEmitter.emit('password:hashed', {
        userId,
        timestamp: new Date(),
      });

      return hashedPassword;
    } catch (error) {
      logger.error('Password hashing failed', { error: error.message, userId });
      throw error;
    }
  }

  // Verify password
  static async verifyPassword(password, hashedPassword, userId, ipAddress) {
    try {
      const isValid = await bcrypt.compare(password, hashedPassword);
      if (!isValid) {
        await AuditLog.logAction({
          userId,
          action: 'PASSWORD_VERIFICATION_FAILED',
          ipAddress,
          status: 'FAILED',
          severity: 'MEDIUM',
          metadata: { algorithm: 'bcrypt' },
        });
        throw new Error('Invalid password');
      }

      await AuditLog.logAction({
        userId,
        action: 'PASSWORD_VERIFIED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { algorithm: 'bcrypt' },
      });

      return isValid;
    } catch (error) {
      logger.error('Password verification failed', { error: error.message, userId });
      throw error;
    }
  }

  // Encrypt data
  static async encryptData(data, userId, ipAddress, keyId = 'default') {
    try {
      const { key, iv } = await this.getEncryptionKey(keyId);
      const cipher = crypto.createCipheriv(
        encryptionConfig.algorithm,
        Buffer.from(key, 'hex'),
        Buffer.from(iv, 'hex')
      );
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      await AuditLog.logAction({
        userId,
        action: 'DATA_ENCRYPTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { algorithm: encryptionConfig.algorithm, keyId },
      });

      userEmitter.emit('data:encrypted', {
        userId,
        keyId,
        timestamp: new Date(),
      });

      return encrypted;
    } catch (error) {
      logger.error('Data encryption failed', { error: error.message, userId });
      throw error;
    }
  }

  // Decrypt data
  static async decryptData(encryptedData, userId, ipAddress, keyId = 'default') {
    try {
      const { key, iv } = await this.getEncryptionKey(keyId);
      const decipher = crypto.createDecipheriv(
        encryptionConfig.algorithm,
        Buffer.from(key, 'hex'),
        Buffer.from(iv, 'hex')
      );
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      await AuditLog.logAction({
        userId,
        action: 'DATA_DECRYPTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { algorithm: encryptionConfig.algorithm, keyId },
      });

      userEmitter.emit('data:decrypted', {
        userId,
        keyId,
        timestamp: new Date(),
      });

      return decrypted;
    } catch (error) {
      logger.error('Data decryption failed', { error: error.message, userId });
      throw error;
    }
  }

  // Generate encryption key (stored only in memory or returned)
  static async generateEncryptionKey(userId, ipAddress) {
    try {
      const key = crypto.randomBytes(32).toString('hex');
      const iv = crypto.randomBytes(16).toString('hex');
      const keyId = crypto.randomBytes(8).toString('hex');

      // ❌ Redis removed — key will need to be stored in DB, memory, or config externally
      // You can implement your own persistence layer if needed

      await AuditLog.logAction({
        userId,
        action: 'ENCRYPTION_KEY_GENERATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { keyId, keyLength: 256 },
      });

      userEmitter.emit('key:generated', {
        userId,
        keyId,
        timestamp: new Date(),
      });

      return { keyId, key, iv };
    } catch (error) {
      logger.error('Encryption key generation failed', { error: error.message, userId });
      throw error;
    }
  }

  // Get encryption key (fallback to default config only)
  static async getEncryptionKey(keyId) {
    try {
      // ❌ Redis removed — always return config default
      return {
        key: encryptionConfig.key,
        iv: encryptionConfig.iv,
      };
    } catch (error) {
      logger.error('Encryption key retrieval failed', { error: error.message, keyId });
      throw error;
    }
  }

  // Rotate encryption key (return a new one; old is dropped)
  static async rotateEncryptionKey(userId, oldKeyId, ipAddress) {
    try {
      const newKey = await this.generateEncryptionKey(userId, ipAddress);

      // ❌ Redis removal — key delete logic skipped

      await AuditLog.logAction({
        userId,
        action: 'ENCRYPTION_KEY_ROTATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { oldKeyId, newKeyId: newKey.keyId },
      });

      userEmitter.emit('key:rotated', {
        userId,
        oldKeyId,
        newKeyId: newKey.keyId,
        timestamp: new Date(),
      });

      return { keyId: newKey.keyId };
    } catch (error) {
      logger.error('Encryption key rotation failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default EncryptionService;
