 
/**
 * security.config.js
 * Professional-level security policies configuration for auth-service-phase3-kafka
 * Defines CORS, CSRF, and session settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  cors: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(',')
      : ['https://api.xai.auth'],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true,
    maxAge: 86400, // 24 hours
  },
  csrf: {
    enabled: process.env.CSRF_ENABLED === 'true',
    secret: process.env.CSRF_SECRET || 'default_csrf_secret_32_bytes_1234567890',
    cookie: {
      name: '_csrf',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    },
  },
  session: {
    secret: process.env.SESSION_SECRET || 'default_session_secret_32_bytes_1234567890',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
  },
  headers: {
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true,
    },
    xssProtection: true,
    noSniff: true,
    frameGuard: 'DENY',
  },
};
 
