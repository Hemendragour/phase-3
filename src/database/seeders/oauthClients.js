 
/**
 * oauthClients.js
 * Professional-level seeder for OAuth clients in auth-service-phase3-kafka
 * Creates OAuth client configurations
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import LoggerUtil from '../../utils/logger.util.js';
import CryptoUtil from '../../utils/crypto.util.js';

const OAUTH_CLIENTS = [
  {
    clientId: CryptoUtil.generateUUID(),
    clientSecret: CryptoUtil.generateSecret(),
    redirectUris: ['https://app.xai.com/callback'],
    scopes: ['openid', 'profile', 'email'],
    createdAt: new Date(),
  },
];

async function seedOAuthClients() {
  try {
    const oauthClients = mongoose.connection.collection('oauthClients');
    for (const client of OAUTH_CLIENTS) {
      const existing = await oauthClients.findOne({ clientId: client.clientId });
      if (!existing) {
        await oauthClients.insertOne(client);
        LoggerUtil.info('OAuth client seeded successfully', { clientId: client.clientId });
      } else {
        LoggerUtil.info('OAuth client already exists', { clientId: client.clientId });
      }
    }
  } catch (error) {
    LoggerUtil.error('OAuth clients seeding failed', { error: error.message });
    throw error;
  }
}

export default seedOAuthClients;
 
