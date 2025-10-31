 
/**
 * jwt.config.js
 * Professional-level JWT configuration for auth-service-phase3-kafka
 * Configures token settings for scalability and security
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  secretKey: process.env.JWT_SECRET_KEY || 'default_jwt_secret_32_bytes_long_1234567890', // 32-byte key
  algorithm: 'HS256',
  accessTokenExpiry: '15m', // 15 minutes
  refreshTokenExpiry: '7d', // 7 days
  issuer: 'auth-service-phase3-kafka',
  audience: 'api.xai.auth',
  keyRotationInterval: 30 * 24 * 60 * 60 * 1000, // 30 days
};
 
