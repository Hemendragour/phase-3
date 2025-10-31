 

// import bcrypt from 'bcrypt';
// import crypto from 'crypto';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { AuditLog, PasswordHistory } from '../models/index.js';
// import encryptionConfig from '../config/security/encryption.config.js';

// class EncryptionService {
//   // Hash password
//   static async hashPassword(password, userId, ipAddress) {
//     try {
//       if (password.length < 8) throw new Error('Password must be at least 8 characters');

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
//         metadata: { algorithm: 'bcrypt' },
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
//       if (!isValid) throw new Error('Invalid password');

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
//   static async encryptData(data, userId, ipAddress) {
//     try {
//       const cipher = crypto.createCipheriv(
//         encryptionConfig.algorithm,
//         Buffer.from(encryptionConfig.key, 'hex'),
//         Buffer.from(encryptionConfig.iv, 'hex')
//       );
//       let encrypted = cipher.update(data, 'utf8', 'hex');
//       encrypted += cipher.final('hex');

//       await AuditLog.logAction({
//         userId,
//         action: 'DATA_ENCRYPTED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { algorithm: encryptionConfig.algorithm },
//       });

//       userEmitter.emit('data:encrypted', {
//         userId,
//         timestamp: new Date(),
//       });

//       return encrypted;
//     } catch (error) {
//       logger.error('Data encryption failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Decrypt data
//   static async decryptData(encryptedData, userId, ipAddress) {
//     try {
//       const decipher = crypto.createDecipheriv(
//         encryptionConfig.algorithm,
//         Buffer.from(encryptionConfig.key, 'hex'),
//         Buffer.from(encryptionConfig.iv, 'hex')
//       );
//       let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
//       decrypted += decipher.final('utf8');

//       await AuditLog.logAction({
//         userId,
//         action: 'DATA_DECRYPTED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { algorithm: encryptionConfig.algorithm },
//       });

//       userEmitter.emit('data:decrypted', {
//         userId,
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

//       await AuditLog.logAction({
//         userId,
//         action: 'ENCRYPTION_KEY_GENERATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'HIGH',
//         metadata: { keyLength: 256 },
//       });

//       userEmitter.emit('key:generated', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { key, iv };
//     } catch (error) {
//       logger.error('Encryption key generation failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default EncryptionService;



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
      if (password.length < 8) throw new Error('Password must be at least 8 characters');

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
        metadata: { algorithm: 'bcrypt' },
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
      if (!isValid) throw new Error('Invalid password');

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
  static async encryptData(data, userId, ipAddress) {
    try {
      const cipher = crypto.createCipheriv(
        encryptionConfig.algorithm,
        Buffer.from(encryptionConfig.key, 'hex'),
        Buffer.from(encryptionConfig.iv, 'hex')
      );
      let encrypted = cipher.update(data, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      await AuditLog.logAction({
        userId,
        action: 'DATA_ENCRYPTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { algorithm: encryptionConfig.algorithm },
      });

      userEmitter.emit('data:encrypted', {
        userId,
        timestamp: new Date(),
      });

      return encrypted;
    } catch (error) {
      logger.error('Data encryption failed', { error: error.message, userId });
      throw error;
    }
  }

  // Decrypt data
  static async decryptData(encryptedData, userId, ipAddress) {
    try {
      const decipher = crypto.createDecipheriv(
        encryptionConfig.algorithm,
        Buffer.from(encryptionConfig.key, 'hex'),
        Buffer.from(encryptionConfig.iv, 'hex')
      );
      let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      await AuditLog.logAction({
        userId,
        action: 'DATA_DECRYPTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { algorithm: encryptionConfig.algorithm },
      });

      userEmitter.emit('data:decrypted', {
        userId,
        timestamp: new Date(),
      });

      return decrypted;
    } catch (error) {
      logger.error('Data decryption failed', { error: error.message, userId });
      throw error;
    }
  }

  // Generate encryption key (caller must persist/store it securely)
  static async generateEncryptionKey(userId, ipAddress) {
    try {
      const key = crypto.randomBytes(32).toString('hex');
      const iv = crypto.randomBytes(16).toString('hex');

      await AuditLog.logAction({
        userId,
        action: 'ENCRYPTION_KEY_GENERATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { keyLength: 256 },
      });

      userEmitter.emit('key:generated', {
        userId,
        timestamp: new Date(),
      });

      return { key, iv };
    } catch (error) {
      logger.error('Encryption key generation failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default EncryptionService;
