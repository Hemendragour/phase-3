 
// src/config/security/session.config.js
import dotenv from 'dotenv';

dotenv.config();

const sessionConfig = {
  secret: process.env.SESSION_SECRET || 'your-secure-session-secret',
  name: process.env.SESSION_NAME || 'auth-session',
  cookie: {
    maxAge: parseInt(process.env.SESSION_COOKIE_MAX_AGE) || 24 * 60 * 60 * 1000, // 24 hours in ms
    secure: process.env.SESSION_COOKIE_SECURE === 'true', // true in production
    httpOnly: true,
    sameSite: process.env.SESSION_COOKIE_SAME_SITE || 'lax',
  },
  redis: {
url: `redis://${process.env.REDIS_HOST || '127.0.0.1'}:${process.env.REDIS_PORT || '7001'}`,    ttl: parseInt(process.env.SESSION_REDIS_TTL) || 86400, // 24 hours in seconds
  },
  resave: false,
  saveUninitialized: false,
};

export default sessionConfig;
 
