 
/**
 * events.types.js
 * Professional-level event type definitions for auth-service-phase3-kafka
 * Defines event types for validation and consistency
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export const EVENT_TYPES = {
  AUTH: {
    LOGIN_SUCCESS: 'LOGIN_SUCCESS',
    LOGIN_FAILED: 'LOGIN_FAILED',
    LOGOUT_SUCCESS: 'LOGOUT_SUCCESS',
    TOKEN_REFRESH_SUCCESS: 'TOKEN_REFRESH_SUCCESS',
  },
  USER: {
    PROFILE_UPDATED: 'PROFILE_UPDATED',
    REGISTRATION_SUCCESS: 'REGISTRATION_SUCCESS',
    ACCOUNT_DELETED: 'ACCOUNT_DELETED',
  },
  SYSTEM: {
    SERVICE_HEALTH: 'SERVICE_HEALTH',
    SYSTEM_ERROR: 'SYSTEM_ERROR',
    CONFIG_UPDATED: 'CONFIG_UPDATED',
  },
  NOTIFICATION: [
    'login-success',
    'profile-updated',
    'welcome',
    'password-reset',
  ],
};

// Flatten AUTH event types for validation
EVENT_TYPES.AUTH = Object.values(EVENT_TYPES.AUTH);
// Flatten USER event types for validation
EVENT_TYPES.USER = Object.values(EVENT_TYPES.USER);
// Flatten SYSTEM event types for validation
EVENT_TYPES.SYSTEM = Object.values(EVENT_TYPES.SYSTEM);
 
