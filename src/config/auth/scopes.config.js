 
/**
 * scopes.config.js
 * Professional-level OAuth scopes configuration for auth-service-phase3-kafka
 * Defines API access permissions
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  scopes: {
    'user.read': 'Read user profile data',
    'user.write': 'Update user profile data',
    'session.read': 'Read session data',
    'session.write': 'Manage session data',
    'notification.send': 'Send notifications',
    'notification.read': 'Read notification history',
    'auth.mfa': 'Manage MFA settings',
    'auth.oauth': 'Access OAuth endpoints',
  },
  defaultScopes: ['user.read', 'session.read'],
  adminScopes: ['user.read', 'user.write', 'session.read', 'session.update', 'notification.send'],
};
 
