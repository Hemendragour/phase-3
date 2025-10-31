 
// src/config/security/encryption.config.js
import dotenv from 'dotenv';

dotenv.config();

const encryptionConfig = {
  algorithm: process.env.ENCRYPTION_ALGORITHM || 'aes-256-cbc',
  key: process.env.ENCRYPTION_KEY || 'your-32-char-secure-encryption-key', // Must be 32 bytes for AES-256
  ivLength: parseInt(process.env.ENCRYPTION_IV_LENGTH) || 16, // IV length for AES
};

export default encryptionConfig;
 
