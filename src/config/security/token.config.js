// src/config/security/token.config.js
import dotenv from 'dotenv';

dotenv.config();

const tokenConfig = {
  jwtSecret: process.env.JWT_SECRET || 'default-jwt-secret-secure-this-in-production',
  accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  refreshTokenExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  issuer: process.env.JWT_ISSUER || 'auth-service-phase3',
  algorithm: process.env.JWT_ALGORITHM || 'HS256',
};

export default tokenConfig;
