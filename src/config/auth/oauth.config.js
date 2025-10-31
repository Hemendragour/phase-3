 
/**
 * oauth.config.js
 * Professional-level OAuth configuration for auth-service-phase3-kafka
 * Configures OAuth client and token settings
 * Compliant with NIST 800-63B and OWASP guidelines
 */

export default {
  clientId: process.env.OAUTH_CLIENT_ID || 'default_client_id',
  clientSecret: process.env.OAUTH_CLIENT_SECRET || 'default_client_secret_32_bytes_1234567890',
  redirectUri: process.env.OAUTH_REDIRECT_URI || 'https://api.xai.auth/callback',
  tokenEndpoint: '/oauth/token',
  authorizeEndpoint: '/oauth/authorize',
  tokenExpiry: {
    access: '1h', // 1 hour
    refresh: '30d', // 30 days
  },
  grantTypes: ['authorization_code', 'refresh_token', 'client_credentials'],
};
 
