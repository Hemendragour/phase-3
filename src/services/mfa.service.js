
// /**
//  * mfa.service.js
//  * Professional-level MFA service for auth-service-phase3-kafka
//  * Handles multi-factor authentication setup and verification
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { User, MFAToken, Device, AuditLog, LoginAttempt } from '../models/index.js';
// import mfaConfig from '../config/security/mfa.config.js';
// import { authenticator } from 'otplib';
// import crypto from 'crypto';

// // Redis client
// const redisClient = new Redis(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     maxRetriesPerRequest: 10,
//     retryStrategy: (times) => {
//       const delay = Math.min(times * 100, 3000);
//       logger.warn(`Redis retry attempt ${times}`, { error: 'Connection failed' });
//       if (times > 10) {
//         logger.error('Redis retry time exhausted');
//         return null;
//       }
//       return delay;
//     },
//   },
// });

// class MFAService {
//   // Generate MFA secret and QR code (for TOTP)
//   static async generateMFASecret(userId, method = 'totp', ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');
//       if (user.mfaEnabled) throw new Error('MFA already enabled');

//       const secret = authenticator.generateSecret();
//       const issuer = mfaConfig.issuer;
//       const otpauth = authenticator.keyuri(user.email, issuer, secret);

//       const mfaToken = new MFAToken({
//         userId,
//         method,
//         secret: crypto.createHash('sha256').update(secret).digest('hex'),
//         expiresAt: new Date(Date.now() + mfaConfig.setupExpiry),
//       });
//       await mfaToken.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_SECRET_GENERATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { method, deviceId },
//       });

//       userEmitter.emit('mfa:setup_initiated', {
//         userId,
//         method,
//         timestamp: new Date(),
//       });

//       return { secret, otpauth, tokenId: mfaToken._id };
//     } catch (error) {
//       logger.error('MFA secret generation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Verify MFA token
//   static async verifyMFAToken(userId, token, ipAddress, deviceId) {
//     try {
//       const mfaToken = await MFAToken.findOne({ userId, isActive: true });
//       if (!mfaToken) throw new Error('MFA not configured');

//       const isValid = authenticator.verify({
//         token,
//         secret: Buffer.from(mfaToken.secret, 'hex').toString(),
//       });
//       if (!isValid) {
//         await LoginAttempt.recordAttempt(userId, ipAddress, 'two_factor', 'failed', {
//           deviceId,
//           failureReason: 'invalid_2fa',
//         });
//         throw new Error('Invalid MFA token');
//       }

//       const user = await User.findById(userId);
//       user.mfaEnabled = true;
//       user.mfaMethod = mfaToken.method;
//       await user.save();

//       await Device.updateOne(
//         { deviceId, userId, isActive: true },
//         { isVerified: true, verifiedAt: new Date(), trustLevel: 'trusted' }
//       );

//       mfaToken.isActive = false;
//       mfaToken.verifiedAt = new Date();
//       await mfaToken.save();

//       await redisClient.del(`mfa:${userId}`);

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_VERIFIED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { method: mfaToken.method, deviceId },
//       });

//       userEmitter.emit('mfa:verified', {
//         userId,
//         method: mfaToken.method,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('MFA verification failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Disable MFA
//   static async disableMFA(userId, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');
//       if (!user.mfaEnabled) throw new Error('MFA not enabled');

//       user.mfaEnabled = false;
//       user.mfaMethod = null;
//       await user.save();

//       await MFAToken.deleteMany({ userId });

//       await redisClient.del(`mfa:${userId}`);

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_DISABLED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId },
//       });

//       userEmitter.emit('mfa:disabled', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('MFA disable failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Generate backup codes
//   static async generateBackupCodes(userId, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');

//       const codes = Array.from({ length: mfaConfig.backupCodeCount }, () =>
//         crypto.randomBytes(8).toString('hex')
//       );
//       const hashedCodes = codes.map((code) =>
//         crypto.createHash('sha256').update(code).digest('hex')
//       );

//       const mfaToken = new MFAToken({
//         userId,
//         method: 'backup',
//         secret: hashedCodes,
//         expiresAt: null, // Backup codes don't expire
//       });
//       await mfaToken.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_BACKUP_CODES_GENERATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId, codeCount: codes.length },
//       });

//       userEmitter.emit('mfa:backup_codes_generated', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { backupCodes: codes };
//     } catch (error) {
//       logger.error('MFA backup codes generation failed', { error: error.message, userId });
//       throw error;
//     }
//   }

//   // Verify backup code
//   static async verifyBackupCode(userId, code, ipAddress, deviceId) {
//     try {
//       const hashedCode = crypto.createHash('sha256').update(code).digest('hex');
//       const mfaToken = await MFAToken.findOne({
//         userId,
//         method: 'backup',
//         secret: hashedCode,
//         isActive: true,
//       });

//       if (!mfaToken) {
//         await LoginAttempt.recordAttempt(userId, ipAddress, 'two_factor', 'failed', {
//           deviceId,
//           failureReason: 'invalid_2fa',
//         });
//         throw new Error('Invalid backup code');
//       }

//       mfaToken.isActive = false;
//       mfaToken.verifiedAt = new Date();
//       await mfaToken.save();

//       await Device.updateOne(
//         { deviceId, userId, isActive: true },
//         { isVerified: true, verifiedAt: new Date(), trustLevel: 'trusted' }
//       );

//       await AuditLog.logAction({
//         userId,
//         action: 'MFA_BACKUP_CODE_USED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { deviceId },
//       });

//       userEmitter.emit('mfa:backup_code_used', {
//         userId,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('MFA backup code verification failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default MFAService;



/**
 * mfa.service.js
 * Professional-level MFA service for auth-service-phase3-kafka
 * Handles multi-factor authentication setup and verification
 * Compliant with NIST 800-63B and OWASP guidelines
 */

/**
 * mfa.service.js
 * Professional-level MFA service for auth-service-phase3-kafka
 * Handles multi-factor authentication setup and verification
 * Compliant with NIST 800-63B and OWASP guidelines
 */

// import Redis from 'ioredis';
// import { authenticator } from 'otplib';
// import crypto from 'crypto';
// import QRCode from 'qrcode';
// import redisConfig from '../config/database/redis.config.js';
// import UserEmitter from '../events/emitters/user.emitter.js';
// import LoggerUtil from '../utils/logger.util.js';
// import User from '../models/User.js';
// import MFAToken from '../models/MFAToken.js';
// import Device from '../models/Device.js';
// import AuditLog from '../models/AuditLog.js';
// import LoginAttempt from '../models/LoginAttempt.js';
// import mfaConfig from '../config/auth/mfa.config.js';
// import { recordMfaAttempt } from '../observability/metrics/custom-metrics.js';
// import KafkaUtil from '../utils/kafka.util.js';
// import constants from '../utils/constants.util.js';

// // Initialize logger instance
// const logger = new LoggerUtil();

// // Redis client with cluster support
// const redisClient = new Redis.Cluster(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     tls: redisConfig.tls,
//   },
//   maxRetriesPerRequest: 10,
//   enableReadyCheck: true,
//   retryDelayOnFailover: 100,
//   retryDelayOnClusterDown: 300,
//   slotsRefreshTimeout: 3000,
//   clusterRetryStrategy: (times) => {
//   const delay = Math.min(times * 100, 3000);

//   // Safe logger usage with fallback
//   try {
//     // Check if logger exists and has warn method
//     if (typeof logger !== 'undefined' && logger && typeof logger.warn === 'function') {
//       logger.warn(`Redis cluster retry attempt ${times}`, {
//         error: 'Connection failed',
//         delay
//       });
//     } else {
//       console.warn(`Redis cluster retry attempt ${times}`, {
//         error: 'Connection failed',
//         delay
//       });
//     }

//     if (times > 10) {
//       if (typeof logger !== 'undefined' && logger && typeof logger.error === 'function') {
//         logger.error('Redis cluster retry limit exhausted');
//       } else {
//         console.error('Redis cluster retry limit exhausted');
//       }
//       return null;
//     }
//   } catch (error) {
//     // Fallback to console if logger fails
//     console.warn(`Redis cluster retry attempt ${times} - Logger error:`, error.message);
//     if (times > 10) {
//       console.error('Redis cluster retry limit exhausted');
//       return null;
//     }
//   }

//   return delay;
// },
// });

// // Redis connection error handling
// redisClient.on('error', (error) => {
//   logger.error('Redis cluster error', { 
//     error: error.message,
//     stack: error.stack 
//   });
// });

// redisClient.on('ready', () => {
//   logger.info('Redis cluster connection ready');
// });

// class MFAService {
//   /**
//    * Generate MFA secret and QR code (for TOTP)
//    */
//   static async generateMFASecret(userId, method = 'totp', ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId).select('+email');
//       if (!user) {
//         throw new Error('User not found');
//       }

//       if (user.mfaEnabled) {
//         throw new Error('MFA already enabled');
//       }

//       let response = {};

//       if (method === 'totp') {
//         // Generate TOTP secret
//         const secret = authenticator.generateSecret();
//         const issuer = mfaConfig.issuer || 'AuthService';
//         const label = user.email;
//         const otpauth = authenticator.keyuri(label, issuer, secret);

//         // Generate QR code
//         const qrCodeDataUrl = await QRCode.toDataURL(otpauth);

//         // Store encrypted secret temporarily
//         const encryptedSecret = this._encryptSecret(secret);

//         const mfaToken = await MFAToken.create({
//           userId,
//           method,
//           secret: encryptedSecret,
//           isActive: false, // Not active until verified
//           expiresAt: new Date(Date.now() + mfaConfig.setupExpiry),
//         });

//         // Cache setup data temporarily
//         await redisClient.setex(
//           `mfa:setup:${userId}`,
//           mfaConfig.setupExpiry / 1000,
//           JSON.stringify({
//             tokenId: mfaToken._id.toString(),
//             method,
//             timestamp: new Date().toISOString()
//           })
//         );

//         response = {
//           method,
//           secret, // Send once during setup
//           qrCode: qrCodeDataUrl,
//           otpauth,
//           tokenId: mfaToken._id.toString(),
//           expiresAt: mfaToken.expiresAt
//         };

//       } else if (method === 'sms' || method === 'email') {
//         // For SMS/Email MFA
//         const verificationCode = this._generateVerificationCode();
//         const hashedCode = crypto.createHash('sha256').update(verificationCode).digest('hex');

//         const mfaToken = await MFAToken.create({
//           userId,
//           method,
//           secret: hashedCode,
//           isActive: false,
//           expiresAt: new Date(Date.now() + mfaConfig.codeExpiry),
//         });

//         // Send verification code via Kafka
//         await KafkaUtil.sendNotificationEvent({
//           notificationId: crypto.randomUUID(),
//           userId,
//           channels: [method],
//           template: `mfa_${method}_setup`,
//           priority: 'high',
//           data: {
//             code: verificationCode,
//             expiresInMinutes: mfaConfig.codeExpiry / 60000,
//             email: user.email,
//           }
//         });

//         response = {
//           method,
//           tokenId: mfaToken._id.toString(),
//           codeSent: true,
//           expiresAt: mfaToken.expiresAt
//         };
//       }

//       // Audit log
//       await AuditLog.create({
//         userId,
//         action: 'MFA_SETUP_INITIATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { method, deviceId },
//       });

//       // Emit event
//       UserEmitter.emit('mfa:setup_initiated', {
//         userId,
//         method,
//         deviceId,
//         timestamp: new Date(),
//       });

//       // Record metric
//       recordMfaAttempt(method, 'setup_initiated');

//       return response;
//     } catch (error) {
//       logger.error('MFA secret generation failed', { 
//         error: error.message,
//         stack: error.stack,
//         userId,
//         method 
//       });

//       recordMfaAttempt(method, 'setup_failed');
//       throw error;
//     }
//   }

//   /**
//    * Verify MFA token
//    */
//   static async verifyMFAToken(userId, token, ipAddress, deviceId) {
//     try {
//       // Get active MFA token
//       const mfaToken = await MFAToken.findOne({ 
//         userId, 
//         isActive: true,
//         method: { $ne: 'backup' }
//       });

//       if (!mfaToken) {
//         throw new Error('MFA not configured');
//       }

//       let isValid = false;

//       if (mfaToken.method === 'totp') {
//         // Verify TOTP token
//         const decryptedSecret = this._decryptSecret(mfaToken.secret);
//         isValid = authenticator.verify({
//           token,
//           secret: decryptedSecret,
//           window: mfaConfig.totpWindow || 1,
//         });
//       } else if (mfaToken.method === 'sms' || mfaToken.method === 'email') {
//         // Verify code
//         const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
//         isValid = mfaToken.secret === hashedToken && new Date() < mfaToken.expiresAt;
//       }

//       if (!isValid) {
//         // Record failed attempt
//         await LoginAttempt.create({
//           userId,
//           ipAddress,
//           loginType: 'two_factor',
//           status: 'failed',
//           metadata: {
//             deviceId,
//             failureReason: 'invalid_mfa_token',
//             method: mfaToken.method
//           }
//         });

//         recordMfaAttempt(mfaToken.method, 'failure');
//         throw new Error('Invalid MFA token');
//       }

//       // Update user MFA status
//       await User.findByIdAndUpdate(userId, {
//         mfaEnabled: true,
//         mfaMethod: mfaToken.method,
//         lastMfaVerification: new Date()
//       });

//       // Update device trust
//       if (deviceId) {
//         await Device.findOneAndUpdate(
//           { deviceId, userId },
//           { 
//             isVerified: true, 
//             verifiedAt: new Date(), 
//             trustLevel: 'trusted',
//             lastActivity: new Date()
//           },
//           { upsert: true }
//         );
//       }

//       // Mark token as verified (keep it active for future verifications)
//       mfaToken.verifiedAt = new Date();
//       mfaToken.lastUsedAt = new Date();
//       await mfaToken.save();

//       // Clear setup cache
//       await redisClient.del(`mfa:setup:${userId}`);

//       // Audit log
//       await AuditLog.create({
//         userId,
//         action: 'MFA_VERIFIED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { 
//           method: mfaToken.method, 
//           deviceId 
//         },
//       });

//       // Emit event
//       UserEmitter.emit('mfa:verified', {
//         userId,
//         method: mfaToken.method,
//         deviceId,
//         timestamp: new Date(),
//       });

//       // Record metric
//       recordMfaAttempt(mfaToken.method, 'success');

//       return { 
//         success: true,
//         method: mfaToken.method
//       };
//     } catch (error) {
//       logger.error('MFA verification failed', { 
//         error: error.message,
//         stack: error.stack,
//         userId 
//       });
//       throw error;
//     }
//   }

//   /**
//    * Disable MFA
//    */
//   static async disableMFA(userId, password, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId).select('+password +mfaEnabled');
//       if (!user) {
//         throw new Error('User not found');
//       }

//       if (!user.mfaEnabled) {
//         throw new Error('MFA not enabled');
//       }

//       // Verify password before disabling MFA
//       const isPasswordValid = await user.comparePassword(password);
//       if (!isPasswordValid) {
//         throw new Error('Invalid password');
//       }

//       // Update user
//       user.mfaEnabled = false;
//       user.mfaMethod = null;
//       user.lastMfaVerification = null;
//       await user.save();

//       // Delete all MFA tokens
//       await MFAToken.deleteMany({ userId });

//       // Clear MFA cache
//       await redisClient.del(`mfa:setup:${userId}`);
//       await redisClient.del(`mfa:${userId}`);

//       // Audit log
//       await AuditLog.create({
//         userId,
//         action: 'MFA_DISABLED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'HIGH',
//         metadata: { deviceId },
//       });

//       // Emit event
//       UserEmitter.emit('mfa:disabled', {
//         userId,
//         deviceId,
//         timestamp: new Date(),
//       });

//       // Send notification
//       await KafkaUtil.sendNotificationEvent({
//         notificationId: crypto.randomUUID(),
//         userId,
//         channels: ['email'],
//         template: 'mfa_disabled',
//         priority: 'high',
//         data: {
//           email: user.email,
//           ipAddress,
//           timestamp: new Date().toISOString()
//         }
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('MFA disable failed', { 
//         error: error.message,
//         stack: error.stack,
//         userId 
//       });
//       throw error;
//     }
//   }

//   /**
//    * Generate backup codes
//    */
//   static async generateBackupCodes(userId, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) {
//         throw new Error('User not found');
//       }

//       if (!user.mfaEnabled) {
//         throw new Error('MFA must be enabled first');
//       }

//       // Delete existing backup codes
//       await MFAToken.deleteMany({ 
//         userId, 
//         method: 'backup' 
//       });

//       // Generate new codes
//       const codes = [];
//       const hashedCodes = [];

//       for (let i = 0; i < mfaConfig.backupCodeCount; i++) {
//         const code = crypto.randomBytes(4).toString('hex').toUpperCase();
//         codes.push(code);
//         hashedCodes.push(crypto.createHash('sha256').update(code).digest('hex'));
//       }

//       // Store each backup code separately for individual use tracking
//       const backupTokens = hashedCodes.map(hashedCode => ({
//         userId,
//         method: 'backup',
//         secret: hashedCode,
//         isActive: true,
//         expiresAt: null, // Backup codes don't expire
//       }));

//       await MFAToken.insertMany(backupTokens);

//       // Audit log
//       await AuditLog.create({
//         userId,
//         action: 'MFA_BACKUP_CODES_GENERATED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { 
//           deviceId, 
//           codeCount: codes.length 
//         },
//       });

//       // Emit event
//       UserEmitter.emit('mfa:backup_codes_generated', {
//         userId,
//         codeCount: codes.length,
//         timestamp: new Date(),
//       });

//       return { 
//         backupCodes: codes,
//         generatedAt: new Date()
//       };
//     } catch (error) {
//       logger.error('MFA backup codes generation failed', { 
//         error: error.message,
//         stack: error.stack,
//         userId 
//       });
//       throw error;
//     }
//   }

//   /**
//    * Verify backup code
//    */
//   static async verifyBackupCode(userId, code, ipAddress, deviceId) {
//     try {
//       const hashedCode = crypto.createHash('sha256').update(code.toUpperCase()).digest('hex');

//       // Find and use the backup code
//       const mfaToken = await MFAToken.findOne({
//         userId,
//         method: 'backup',
//         secret: hashedCode,
//         isActive: true,
//       });

//       if (!mfaToken) {
//         // Record failed attempt
//         await LoginAttempt.create({
//           userId,
//           ipAddress,
//           loginType: 'two_factor',
//           status: 'failed',
//           metadata: {
//             deviceId,
//             failureReason: 'invalid_backup_code',
//             method: 'backup'
//           }
//         });

//         recordMfaAttempt('backup', 'failure');
//         throw new Error('Invalid backup code');
//       }

//       // Mark code as used
//       mfaToken.isActive = false;
//       mfaToken.usedAt = new Date();
//       await mfaToken.save();

//       // Update device trust
//       if (deviceId) {
//         await Device.findOneAndUpdate(
//           { deviceId, userId },
//           { 
//             isVerified: true, 
//             verifiedAt: new Date(), 
//             trustLevel: 'trusted',
//             lastActivity: new Date()
//           },
//           { upsert: true }
//         );
//       }

//       // Get remaining backup codes count
//       const remainingCodes = await MFAToken.countDocuments({
//         userId,
//         method: 'backup',
//         isActive: true
//       });

//       // Audit log
//       await AuditLog.create({
//         userId,
//         action: 'MFA_BACKUP_CODE_USED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'HIGH',
//         metadata: { 
//           deviceId,
//           remainingCodes 
//         },
//       });

//       // Emit event
//       UserEmitter.emit('mfa:backup_code_used', {
//         userId,
//         remainingCodes,
//         timestamp: new Date(),
//       });

//       // Record metric
//       recordMfaAttempt('backup', 'success');

//       // Send notification if low on backup codes
//       if (remainingCodes <= 2) {
//         await KafkaUtil.sendNotificationEvent({
//           notificationId: crypto.randomUUID(),
//           userId,
//           channels: ['email'],
//           template: 'low_backup_codes',
//           priority: 'medium',
//           data: {
//             remainingCodes,
//             timestamp: new Date().toISOString()
//           }
//         });
//       }

//       return { 
//         success: true,
//         remainingCodes
//       };
//     } catch (error) {
//       logger.error('MFA backup code verification failed', { 
//         error: error.message,
//         stack: error.stack,
//         userId 
//       });
//       throw error;
//     }
//   }

//   /**
//    * Get MFA status for user
//    */
//   static async getMFAStatus(userId) {
//     try {
//       const user = await User.findById(userId).select('mfaEnabled mfaMethod lastMfaVerification');
//       if (!user) {
//         throw new Error('User not found');
//       }

//       const backupCodesCount = await MFAToken.countDocuments({
//         userId,
//         method: 'backup',
//         isActive: true
//       });

//       const activeMfaToken = await MFAToken.findOne({
//         userId,
//         isActive: true,
//         method: { $ne: 'backup' }
//       }).select('method createdAt lastUsedAt');

//       return {
//         enabled: user.mfaEnabled,
//         method: user.mfaMethod,
//         lastVerification: user.lastMfaVerification,
//         backupCodesCount,
//         tokenInfo: activeMfaToken ? {
//           createdAt: activeMfaToken.createdAt,
//           lastUsedAt: activeMfaToken.lastUsedAt
//         } : null
//       };
//     } catch (error) {
//       logger.error('Failed to get MFA status', { 
//         error: error.message,
//         userId 
//       });
//       throw error;
//     }
//   }

//   /**
//    * Request MFA verification code (for SMS/Email)
//    */
//   static async requestVerificationCode(userId, method, ipAddress) {
//     try {
//       if (!['sms', 'email'].includes(method)) {
//         throw new Error('Invalid verification method');
//       }

//       const user = await User.findById(userId).select('+email +phoneNumber');
//       if (!user) {
//         throw new Error('User not found');
//       }

//       // Check if MFA is already enabled
//       if (!user.mfaEnabled || user.mfaMethod !== method) {
//         throw new Error(`MFA not enabled for ${method}`);
//       }

//       // Generate new verification code
//       const verificationCode = this._generateVerificationCode();
//       const hashedCode = crypto.createHash('sha256').update(verificationCode).digest('hex');

//       // Update existing token or create new one
//       await MFAToken.findOneAndUpdate(
//         { userId, method, isActive: true },
//         {
//           secret: hashedCode,
//           expiresAt: new Date(Date.now() + mfaConfig.codeExpiry),
//           lastUsedAt: null
//         },
//         { upsert: true, new: true }
//       );

//       // Send verification code
//       await KafkaUtil.sendNotificationEvent({
//         notificationId: crypto.randomUUID(),
//         userId,
//         channels: [method],
//         template: `mfa_${method}_code`,
//         priority: 'high',
//         data: {
//           code: verificationCode,
//           expiresInMinutes: mfaConfig.codeExpiry / 60000,
//           email: user.email,
//           phoneNumber: user.phoneNumber
//         }
//       });

//       // Audit log
//       await AuditLog.create({
//         userId,
//         action: 'MFA_CODE_REQUESTED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { method },
//       });

//       return {
//         success: true,
//         method,
//         expiresAt: new Date(Date.now() + mfaConfig.codeExpiry)
//       };
//     } catch (error) {
//       logger.error('Failed to request verification code', { 
//         error: error.message,
//         userId,
//         method 
//       });
//       throw error;
//     }
//   }

//   // Helper methods
//   static _encryptSecret(secret) {
//     const algorithm = 'aes-256-gcm';
//     const key = Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'hex');
//     const iv = crypto.randomBytes(16);
//     const cipher = crypto.createCipheriv(algorithm, key, iv);

//     let encrypted = cipher.update(secret, 'utf8', 'hex');
//     encrypted += cipher.final('hex');

//     const authTag = cipher.getAuthTag();

//     return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
//   }

//   static _decryptSecret(encryptedSecret) {
//     const algorithm = 'aes-256-gcm';
//     const key = Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'hex');

//     const parts = encryptedSecret.split(':');
//     const iv = Buffer.from(parts[0], 'hex');
//     const authTag = Buffer.from(parts[1], 'hex');
//     const encrypted = parts[2];

//     const decipher = crypto.createDecipheriv(algorithm, key, iv);
//     decipher.setAuthTag(authTag);

//     let decrypted = decipher.update(encrypted, 'hex', 'utf8');
//     decrypted += decipher.final('utf8');

//     return decrypted;
//   }

//   static _generateVerificationCode() {
//     return crypto.randomInt(100000, 999999).toString();
//   }
// }

// export default MFAService;

// import Redis from 'ioredis';
import { authenticator } from 'otplib';
import crypto from 'crypto';
import QRCode from 'qrcode';
// import redisConfig from '../config/database/redis.config.js';
import UserEmitter from '../events/emitters/user.emitter.js';
import LoggerUtil from '../utils/logger.util.js';
import User from '../models/User.js';
import MFAToken from '../models/MFAToken.js';
import Device from '../models/Device.js';
import AuditLog from '../models/AuditLog.js';
import LoginAttempt from '../models/LoginAttempt.js';
import mfaConfig from '../config/auth/mfa.config.js';
import { recordMfaAttempt } from '../observability/metrics/custom-metrics.js';
import KafkaUtil from '../utils/kafka.util.js';
import constants from '../utils/constants.util.js';

// Initialize logger instance properly
const logger = LoggerUtil.getInstance ? LoggerUtil.getInstance() : new LoggerUtil();

// Safe logger wrapper to prevent errors
const safeLogger = {
  error: (...args) => {
    try {
      if (logger && typeof logger.error === 'function') {
        logger.error(...args);
      } else {
        console.error('[MFA Service Error]', ...args);
      }
    } catch (e) {
      console.error('[MFA Service Error]', ...args);
    }
  },
  warn: (...args) => {
    try {
      if (logger && typeof logger.warn === 'function') {
        logger.warn(...args);
      } else {
        console.warn('[MFA Service Warn]', ...args);
      }
    } catch (e) {
      console.warn('[MFA Service Warn]', ...args);
    }
  },
  info: (...args) => {
    try {
      if (logger && typeof logger.info === 'function') {
        logger.info(...args);
      } else {
        console.log('[MFA Service Info]', ...args);
      }
    } catch (e) {
      console.log('[MFA Service Info]', ...args);
    }
  }
};

// Redis client with cluster support
// const redisClient = new Redis.Cluster(redisConfig.clusterNodes, {
//   redisOptions: {
//     password: redisConfig.password,
//     tls: redisConfig.tls,
//   },
//   maxRetriesPerRequest: 10,
//   enableReadyCheck: true,
//   retryDelayOnFailover: 100,
//   retryDelayOnClusterDown: 300,
//   slotsRefreshTimeout: 3000,
//   clusterRetryStrategy: (times) => {
//     const delay = Math.min(times * 100, 3000);

//     // Use safe logger
//     safeLogger.warn(`Redis cluster retry attempt ${times}`, {
//       error: 'Connection failed',
//       delay
//     });

//     if (times > 10) {
//       safeLogger.error('Redis cluster retry limit exhausted');
//       return null;
//     }

//     return delay;
//   },
// });

// // Redis connection error handling
// redisClient.on('error', (error) => {
//   safeLogger.error('Redis cluster error', {
//     error: error.message,
//     stack: error.stack
//   });
// });

// redisClient.on('ready', () => {
//   safeLogger.info('Redis cluster connection ready');
// });

// // Add connection event listeners for better error handling
// redisClient.on('connect', () => {
//   safeLogger.info('Redis cluster connecting...');
// });

// redisClient.on('reconnecting', () => {
//   safeLogger.warn('Redis cluster reconnecting...');
// });

// redisClient.on('end', () => {
//   safeLogger.warn('Redis cluster connection ended');
// });

class MFAService {
  /**
   * Generate MFA secret and QR code (for TOTP)
   */
  static async generateMFASecret(userId, method = 'totp', ipAddress, deviceId) {
    try {
      const user = await User.findById(userId).select('+email');
      if (!user) {
        throw new Error('User not found');
      }

      if (user.mfaEnabled) {
        throw new Error('MFA already enabled');
      }

      let response = {};

      if (method === 'totp') {
        // Generate TOTP secret
        const secret = authenticator.generateSecret();
        const issuer = mfaConfig.issuer || 'AuthService';
        const label = user.email;
        const otpauth = authenticator.keyuri(label, issuer, secret);

        // Generate QR code
        const qrCodeDataUrl = await QRCode.toDataURL(otpauth);

        // Store encrypted secret temporarily
        const encryptedSecret = this._encryptSecret(secret);

        const mfaToken = await MFAToken.create({
          userId,
          method,
          secret: encryptedSecret,
          isActive: false, // Not active until verified
          expiresAt: new Date(Date.now() + mfaConfig.setupExpiry),
        });

        // Cache setup data temporarily with error handling
        try {
          await redisClient.setex(
            `mfa:setup:${userId}`,
            mfaConfig.setupExpiry / 1000,
            JSON.stringify({
              tokenId: mfaToken._id.toString(),
              method,
              timestamp: new Date().toISOString()
            })
          );
        } catch (redisError) {
          safeLogger.warn('Failed to cache MFA setup data', { error: redisError.message });
          // Continue without caching
        }

        response = {
          method,
          secret, // Send once during setup
          qrCode: qrCodeDataUrl,
          otpauth,
          tokenId: mfaToken._id.toString(),
          expiresAt: mfaToken.expiresAt
        };

      } else if (method === 'sms' || method === 'email') {
        // For SMS/Email MFA
        const verificationCode = this._generateVerificationCode();
        const hashedCode = crypto.createHash('sha256').update(verificationCode).digest('hex');

        const mfaToken = await MFAToken.create({
          userId,
          method,
          secret: hashedCode,
          isActive: false,
          expiresAt: new Date(Date.now() + mfaConfig.codeExpiry),
        });

        // Send verification code via Kafka
        await KafkaUtil.sendNotificationEvent({
          notificationId: crypto.randomUUID(),
          userId,
          channels: [method],
          template: `mfa_${method}_setup`,
          priority: 'high',
          data: {
            code: verificationCode,
            expiresInMinutes: mfaConfig.codeExpiry / 60000,
            email: user.email,
          }
        });

        response = {
          method,
          tokenId: mfaToken._id.toString(),
          codeSent: true,
          expiresAt: mfaToken.expiresAt
        };
      }

      // Audit log
      await AuditLog.create({
        userId,
        action: 'MFA_SETUP_INITIATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { method, deviceId },
      });

      // Emit event
      UserEmitter.emit('mfa:setup_initiated', {
        userId,
        method,
        deviceId,
        timestamp: new Date(),
      });

      // Record metric
      recordMfaAttempt(method, 'setup_initiated');

      return response;
    } catch (error) {
      safeLogger.error('MFA secret generation failed', {
        error: error.message,
        stack: error.stack,
        userId,
        method
      });

      recordMfaAttempt(method, 'setup_failed');
      throw error;
    }
  }

  /**
   * Verify MFA token
   */
  static async verifyMFAToken(userId, token, ipAddress, deviceId) {
    try {
      // Get active MFA token
      const mfaToken = await MFAToken.findOne({
        userId,
        isActive: true,
        method: { $ne: 'backup' }
      });

      if (!mfaToken) {
        throw new Error('MFA not configured');
      }

      let isValid = false;

      if (mfaToken.method === 'totp') {
        // Verify TOTP token
        const decryptedSecret = this._decryptSecret(mfaToken.secret);
        isValid = authenticator.verify({
          token,
          secret: decryptedSecret,
          window: mfaConfig.totpWindow || 1,
        });
      } else if (mfaToken.method === 'sms' || mfaToken.method === 'email') {
        // Verify code
        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        isValid = mfaToken.secret === hashedToken && new Date() < mfaToken.expiresAt;
      }

      if (!isValid) {
        // Record failed attempt
        await LoginAttempt.create({
          userId,
          ipAddress,
          loginType: 'two_factor',
          status: 'failed',
          metadata: {
            deviceId,
            failureReason: 'invalid_mfa_token',
            method: mfaToken.method
          }
        });

        recordMfaAttempt(mfaToken.method, 'failure');
        throw new Error('Invalid MFA token');
      }

      // Update user MFA status
      await User.findByIdAndUpdate(userId, {
        mfaEnabled: true,
        mfaMethod: mfaToken.method,
        lastMfaVerification: new Date()
      });

      // Update device trust
      if (deviceId) {
        await Device.findOneAndUpdate(
          { deviceId, userId },
          {
            isVerified: true,
            verifiedAt: new Date(),
            trustLevel: 'trusted',
            lastActivity: new Date()
          },
          { upsert: true }
        );
      }

      // Mark token as verified (keep it active for future verifications)
      mfaToken.verifiedAt = new Date();
      mfaToken.lastUsedAt = new Date();
      await mfaToken.save();

      // Clear setup cache with error handling
      try {
        await redisClient.del(`mfa:setup:${userId}`);
      } catch (redisError) {
        safeLogger.warn('Failed to clear MFA setup cache', { error: redisError.message });
      }

      // Audit log
      await AuditLog.create({
        userId,
        action: 'MFA_VERIFIED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: {
          method: mfaToken.method,
          deviceId
        },
      });

      // Emit event
      UserEmitter.emit('mfa:verified', {
        userId,
        method: mfaToken.method,
        deviceId,
        timestamp: new Date(),
      });

      // Record metric
      recordMfaAttempt(mfaToken.method, 'success');

      return {
        success: true,
        method: mfaToken.method
      };
    } catch (error) {
      safeLogger.error('MFA verification failed', {
        error: error.message,
        stack: error.stack,
        userId
      });
      throw error;
    }
  }

  /**
   * Disable MFA
   */
  static async disableMFA(userId, password, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId).select('+password +mfaEnabled');
      if (!user) {
        throw new Error('User not found');
      }

      if (!user.mfaEnabled) {
        throw new Error('MFA not enabled');
      }

      // Verify password before disabling MFA
      const isPasswordValid = await user.comparePassword(password);
      if (!isPasswordValid) {
        throw new Error('Invalid password');
      }

      // Update user
      user.mfaEnabled = false;
      user.mfaMethod = null;
      user.lastMfaVerification = null;
      await user.save();

      // Delete all MFA tokens
      await MFAToken.deleteMany({ userId });

      // Clear MFA cache with error handling
      try {
        // await redisClient.del(`mfa:setup:${userId}`);
        // await redisClient.del(`mfa:${userId}`);
      } catch (redisError) {
        safeLogger.warn('Failed to clear MFA cache', { error: redisError.message });
      }

      // Audit log
      await AuditLog.create({
        userId,
        action: 'MFA_DISABLED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: { deviceId },
      });

      // Emit event
      UserEmitter.emit('mfa:disabled', {
        userId,
        deviceId,
        timestamp: new Date(),
      });

      // Send notification
      await KafkaUtil.sendNotificationEvent({
        notificationId: crypto.randomUUID(),
        userId,
        channels: ['email'],
        template: 'mfa_disabled',
        priority: 'high',
        data: {
          email: user.email,
          ipAddress,
          timestamp: new Date().toISOString()
        }
      });

      return { success: true };
    } catch (error) {
      safeLogger.error('MFA disable failed', {
        error: error.message,
        stack: error.stack,
        userId
      });
      throw error;
    }
  }

  /**
   * Generate backup codes
   */
  static async generateBackupCodes(userId, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      if (!user.mfaEnabled) {
        throw new Error('MFA must be enabled first');
      }

      // Delete existing backup codes
      await MFAToken.deleteMany({
        userId,
        method: 'backup'
      });

      // Generate new codes
      const codes = [];
      const hashedCodes = [];

      for (let i = 0; i < mfaConfig.backupCodeCount; i++) {
        const code = crypto.randomBytes(4).toString('hex').toUpperCase();
        codes.push(code);
        hashedCodes.push(crypto.createHash('sha256').update(code).digest('hex'));
      }

      // Store each backup code separately for individual use tracking
      const backupTokens = hashedCodes.map(hashedCode => ({
        userId,
        method: 'backup',
        secret: hashedCode,
        isActive: true,
        expiresAt: null, // Backup codes don't expire
      }));

      await MFAToken.insertMany(backupTokens);

      // Audit log
      await AuditLog.create({
        userId,
        action: 'MFA_BACKUP_CODES_GENERATED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: {
          deviceId,
          codeCount: codes.length
        },
      });

      // Emit event
      UserEmitter.emit('mfa:backup_codes_generated', {
        userId,
        codeCount: codes.length,
        timestamp: new Date(),
      });

      return {
        backupCodes: codes,
        generatedAt: new Date()
      };
    } catch (error) {
      safeLogger.error('MFA backup codes generation failed', {
        error: error.message,
        stack: error.stack,
        userId
      });
      throw error;
    }
  }

  /**
   * Verify backup code
   */
  static async verifyBackupCode(userId, code, ipAddress, deviceId) {
    try {
      const hashedCode = crypto.createHash('sha256').update(code.toUpperCase()).digest('hex');

      // Find and use the backup code
      const mfaToken = await MFAToken.findOne({
        userId,
        method: 'backup',
        secret: hashedCode,
        isActive: true,
      });

      if (!mfaToken) {
        // Record failed attempt
        await LoginAttempt.create({
          userId,
          ipAddress,
          loginType: 'two_factor',
          status: 'failed',
          metadata: {
            deviceId,
            failureReason: 'invalid_backup_code',
            method: 'backup'
          }
        });

        recordMfaAttempt('backup', 'failure');
        throw new Error('Invalid backup code');
      }

      // Mark code as used
      mfaToken.isActive = false;
      mfaToken.usedAt = new Date();
      await mfaToken.save();

      // Update device trust
      if (deviceId) {
        await Device.findOneAndUpdate(
          { deviceId, userId },
          {
            isVerified: true,
            verifiedAt: new Date(),
            trustLevel: 'trusted',
            lastActivity: new Date()
          },
          { upsert: true }
        );
      }

      // Get remaining backup codes count
      const remainingCodes = await MFAToken.countDocuments({
        userId,
        method: 'backup',
        isActive: true
      });

      // Audit log
      await AuditLog.create({
        userId,
        action: 'MFA_BACKUP_CODE_USED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'HIGH',
        metadata: {
          deviceId,
          remainingCodes
        },
      });

      // Emit event
      UserEmitter.emit('mfa:backup_code_used', {
        userId,
        remainingCodes,
        timestamp: new Date(),
      });

      // Record metric
      recordMfaAttempt('backup', 'success');

      // Send notification if low on backup codes
      if (remainingCodes <= 2) {
        await KafkaUtil.sendNotificationEvent({
          notificationId: crypto.randomUUID(),
          userId,
          channels: ['email'],
          template: 'low_backup_codes',
          priority: 'medium',
          data: {
            remainingCodes,
            timestamp: new Date().toISOString()
          }
        });
      }

      return {
        success: true,
        remainingCodes
      };
    } catch (error) {
      safeLogger.error('MFA backup code verification failed', {
        error: error.message,
        stack: error.stack,
        userId
      });
      throw error;
    }
  }

  /**
   * Get MFA status for user
   */
  static async getMFAStatus(userId) {
    try {
      const user = await User.findById(userId).select('mfaEnabled mfaMethod lastMfaVerification');
      if (!user) {
        throw new Error('User not found');
      }

      const backupCodesCount = await MFAToken.countDocuments({
        userId,
        method: 'backup',
        isActive: true
      });

      const activeMfaToken = await MFAToken.findOne({
        userId,
        isActive: true,
        method: { $ne: 'backup' }
      }).select('method createdAt lastUsedAt');

      return {
        enabled: user.mfaEnabled,
        method: user.mfaMethod,
        lastVerification: user.lastMfaVerification,
        backupCodesCount,
        tokenInfo: activeMfaToken ? {
          createdAt: activeMfaToken.createdAt,
          lastUsedAt: activeMfaToken.lastUsedAt
        } : null
      };
    } catch (error) {
      safeLogger.error('Failed to get MFA status', {
        error: error.message,
        userId
      });
      throw error;
    }
  }

  /**
   * Request MFA verification code (for SMS/Email)
   */
  static async requestVerificationCode(userId, method, ipAddress) {
    try {
      if (!['sms', 'email'].includes(method)) {
        throw new Error('Invalid verification method');
      }

      const user = await User.findById(userId).select('+email +phoneNumber');
      if (!user) {
        throw new Error('User not found');
      }

      // Check if MFA is already enabled
      if (!user.mfaEnabled || user.mfaMethod !== method) {
        throw new Error(`MFA not enabled for ${method}`);
      }

      // Generate new verification code
      const verificationCode = this._generateVerificationCode();
      const hashedCode = crypto.createHash('sha256').update(verificationCode).digest('hex');

      // Update existing token or create new one
      await MFAToken.findOneAndUpdate(
        { userId, method, isActive: true },
        {
          secret: hashedCode,
          expiresAt: new Date(Date.now() + mfaConfig.codeExpiry),
          lastUsedAt: null
        },
        { upsert: true, new: true }
      );

      // Send verification code
      await KafkaUtil.sendNotificationEvent({
        notificationId: crypto.randomUUID(),
        userId,
        channels: [method],
        template: `mfa_${method}_code`,
        priority: 'high',
        data: {
          code: verificationCode,
          expiresInMinutes: mfaConfig.codeExpiry / 60000,
          email: user.email,
          phoneNumber: user.phoneNumber
        }
      });

      // Audit log
      await AuditLog.create({
        userId,
        action: 'MFA_CODE_REQUESTED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { method },
      });

      return {
        success: true,
        method,
        expiresAt: new Date(Date.now() + mfaConfig.codeExpiry)
      };
    } catch (error) {
      safeLogger.error('Failed to request verification code', {
        error: error.message,
        userId,
        method
      });
      throw error;
    }
  }

  // Helper methods
  static _encryptSecret(secret) {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'hex');
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(algorithm, key, iv);

    let encrypted = cipher.update(secret, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }

  static _decryptSecret(encryptedSecret) {
    const algorithm = 'aes-256-gcm';
    const key = Buffer.from(process.env.MFA_ENCRYPTION_KEY, 'hex');

    const parts = encryptedSecret.split(':');
    const iv = Buffer.from(parts[0], 'hex');
    const authTag = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];

    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  static _generateVerificationCode() {
    return crypto.randomInt(100000, 999999).toString();
  }
}

export default MFAService;
