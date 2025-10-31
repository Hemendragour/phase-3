 
// /**
//  * oauth.service.js
//  * Professional-level OAuth service for auth-service-phase3-kafka
//  * Handles social login via OAuth 2.0 providers
//  * Compliant with NIST 800-63B and OWASP guidelines
//  */

// import axios from 'axios';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import userEmitter from '../events/emitters/user.emitter.js';
// import logger from '../utils/logger.util.js';
// import { User, OAuthClient, Session, AuditLog, LoginAttempt, Device } from '../models/index.js';
// import oauthConfig from '../config/security/oauth.config.js';
// import SessionService from './session.service.js';

// class OAuthService {
//   // Initiate OAuth flow
//   static async initiateOAuthFlow(provider, redirectUri, state) {
//     try {
//       const providerConfig = oauthConfig.providers[provider];
//       if (!providerConfig) throw new Error('Unsupported OAuth provider');

//       const authUrl = new URL(providerConfig.authUrl);
//       const params = {
//         client_id: providerConfig.clientId,
//         redirect_uri: redirectUri,
//         response_type: 'code',
//         scope: providerConfig.scopes.join(' '),
//         state,
//       };
//       Object.entries(params).forEach(([key, value]) => authUrl.searchParams.append(key, value));

//       return { authUrl: authUrl.toString() };
//     } catch (error) {
//       logger.error('OAuth flow initiation failed', { error: error.message, provider });
//       throw error;
//     }
//   }

//   // Handle OAuth callback
//   static async handleOAuthCallback(provider, code, state, redirectUri, ipAddress, deviceData) {
//     try {
//       const providerConfig = oauthConfig.providers[provider];
//       if (!providerConfig) throw new Error('Unsupported OAuth provider');

//       // Exchange code for access token
//       const tokenResponse = await axios.post(providerConfig.tokenUrl, {
//         client_id: providerConfig.clientId,
//         client_secret: providerConfig.clientSecret,
//         code,
//         redirect_uri: redirectUri,
//         grant_type: 'authorization_code',
//       });

//       const accessToken = tokenResponse.data.access_token;
//       if (!accessToken) throw new Error('Failed to retrieve access token');

//       // Fetch user info
//       const userInfo = await axios.get(providerConfig.userInfoUrl, {
//         headers: { Authorization: `Bearer ${accessToken}` },
//       });

//       const email = userInfo.data.email || userInfo.data.email_addresses?.[0];
//       if (!email) throw new Error('Email not provided by provider');

//       let user = await User.findOne({ email });
//       let userId = user?.userId;

//       if (!user) {
//         // Register new user
//         const randomPassword = crypto.randomBytes(16).toString('hex');
//         user = new User({
//           email,
//           password: randomPassword, // Temporary password (not used for OAuth login)
//           oauthProvider: provider,
//           oauthId: userInfo.data.id || userInfo.data.sub,
//         });
//         await user.save();
//         userId = user.userId;

//         const profile = new UserProfile({
//           userId,
//           firstName: userInfo.data.given_name,
//           lastName: userInfo.data.family_name,
//           picture: userInfo.data.picture,
//         });
//         await profile.save();
//       } else if (!user.oauthProvider || user.oauthProvider !== provider) {
//         user.oauthProvider = provider;
//         user.oauthId = userInfo.data.id || userInfo.data.sub;
//         await user.save();
//       }

//       const device = await Device.registerDevice(userId, {
//         deviceType: deviceData.deviceType || 'unknown',
//         deviceName: deviceData.deviceName,
//         os: deviceData.os,
//         browser: deviceData.browser,
//         userAgent: deviceData.userAgent,
//       });

//       const session = await SessionService.createSession(userId, ipAddress, device.deviceId);

//       await LoginAttempt.recordAttempt(userId, ipAddress, 'login', 'success', {
//         deviceId: device.deviceId,
//         metadata: { provider, source: 'oauth' },
//       });

//       await AuditLog.logAction({
//         userId,
//         action: 'OAUTH_LOGIN',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { provider, deviceId: device.deviceId },
//       });

//       userEmitter.emit('login:success', {
//         userId,
//         provider,
//         timestamp: new Date(),
//       });

//       return {
//         userId,
//         sessionId: session.sessionId,
//         accessToken: session.accessToken,
//         refreshToken: session.refreshToken,
//       };
//     } catch (error) {
//       await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
//         failureReason: 'oauth_error',
//         metadata: { provider },
//       });
//       logger.error('OAuth callback failed', { error: error.message, provider });
//       throw error;
//     }
//   }

//   // Unlink OAuth provider
//   static async unlinkOAuthProvider(userId, provider, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');
//       if (!user.oauthProvider || user.oauthProvider !== provider) throw new Error('Provider not linked');

//       user.oauthProvider = null;
//       user.oauthId = null;
//       await user.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'OAUTH_PROVIDER_UNLINKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { provider, deviceId },
//       });

//       userEmitter.emit('oauth:unlinked', {
//         userId,
//         provider,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('OAuth provider unlink failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default OAuthService;


/**
 * oauth.service.js
 * Professional-level OAuth service for auth-service-phase3-kafka
 * Handles OAuth authentication flow
 * Compliant with OAuth 2.0 standards
 */

// import axios from 'axios';
// import crypto from 'crypto';
// import Redis from 'ioredis';
// import redisConfig from '../config/database/redis.config.js';
// import UserEmitter from '../events/emitters/user.emitter.js';
// import LoggerUtil from '../utils/logger.util.js';
// import User from '../models/User.js';
// import UserProfile from '../models/UserProfile.js';
// import OAuthClient from '../models/OAuthClient.js';
// import Session from '../models/Session.js';
// import AuditLog from '../models/AuditLog.js';
// import LoginAttempt from '../models/LoginAttempt.js';
// import Device from '../models/Device.js';
// import oauthConfig from '../config/auth/oauth.config.js';
// import SessionService from './session.service.js';

// // Initialize logger instance
// const logger = new LoggerUtil();

// // Redis client
// // const redisClient = new Redis.Cluster(redisConfig.clusterNodes, {
// //   redisOptions: {
// //     password: redisConfig.password,
// //     tls: redisConfig.tls,
// //   },
// // });

// class OAuthService {
//   // Initiate OAuth flow
//   static async initiateOAuthFlow(provider, redirectUri, state) {
//     try {
//       const providerConfig = oauthConfig.providers[provider];
//       if (!providerConfig) throw new Error('Unsupported OAuth provider');

//       const authUrl = new URL(providerConfig.authUrl);
//       const params = {
//         client_id: providerConfig.clientId,
//         redirect_uri: redirectUri,
//         response_type: 'code',
//         scope: providerConfig.scopes.join(' '),
//         state,
//       };
//       Object.entries(params).forEach(([key, value]) => authUrl.searchParams.append(key, value));

//       return { authUrl: authUrl.toString() };
//     } catch (error) {
//       logger.error('OAuth flow initiation failed', { error: error.message, provider });
//       throw error;
//     }
//   }

//   // Handle OAuth callback
//   static async handleOAuthCallback(provider, code, state, redirectUri, ipAddress, deviceData) {
//     try {
//       const providerConfig = oauthConfig.providers[provider];
//       if (!providerConfig) throw new Error('Unsupported OAuth provider');

//       // Exchange code for access token
//       const tokenResponse = await axios.post(providerConfig.tokenUrl, {
//         client_id: providerConfig.clientId,
//         client_secret: providerConfig.clientSecret,
//         code,
//         redirect_uri: redirectUri,
//         grant_type: 'authorization_code',
//       });

//       const accessToken = tokenResponse.data.access_token;
//       if (!accessToken) throw new Error('Failed to retrieve access token');

//       // Fetch user info
//       const userInfo = await axios.get(providerConfig.userInfoUrl, {
//         headers: { Authorization: `Bearer ${accessToken}` },
//       });

//       const email = userInfo.data.email || userInfo.data.email_addresses?.[0];
//       if (!email) throw new Error('Email not provided by provider');

//       let user = await User.findOne({ email });
//       let userId = user?._id;

//       if (!user) {
//         // Register new user
//         const randomPassword = crypto.randomBytes(16).toString('hex');
//         user = new User({
//           email,
//           password: randomPassword, // Temporary password (not used for OAuth login)
//           oauthProvider: provider,
//           oauthId: userInfo.data.id || userInfo.data.sub,
//         });
//         await user.save();
//         userId = user._id;

//         const profile = new UserProfile({
//           userId,
//           firstName: userInfo.data.given_name,
//           lastName: userInfo.data.family_name,
//           picture: userInfo.data.picture,
//         });
//         await profile.save();
//       } else if (!user.oauthProvider || user.oauthProvider !== provider) {
//         user.oauthProvider = provider;
//         user.oauthId = userInfo.data.id || userInfo.data.sub;
//         await user.save();
//       }

//       const device = await Device.registerDevice(userId, {
//         deviceType: deviceData.deviceType || 'unknown',
//         deviceName: deviceData.deviceName,
//         os: deviceData.os,
//         browser: deviceData.browser,
//         userAgent: deviceData.userAgent,
//       });

//       const session = await SessionService.createSession(userId, ipAddress, device.deviceId);

//       await LoginAttempt.recordAttempt(userId, ipAddress, 'login', 'success', {
//         deviceId: device.deviceId,
//         metadata: { provider, source: 'oauth' },
//       });

//       await AuditLog.logAction({
//         userId,
//         action: 'OAUTH_LOGIN',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'LOW',
//         metadata: { provider, deviceId: device.deviceId },
//       });

//       UserEmitter.emit('login:success', {
//         userId,
//         provider,
//         timestamp: new Date(),
//       });

//       return {
//         userId,
//         sessionId: session.sessionId,
//         accessToken: session.accessToken,
//         refreshToken: session.refreshToken,
//       };
//     } catch (error) {
//       await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
//         failureReason: 'oauth_error',
//         metadata: { provider },
//       });
//       logger.error('OAuth callback failed', { error: error.message, provider });
//       throw error;
//     }
//   }

//   // Unlink OAuth provider
//   static async unlinkOAuthProvider(userId, provider, ipAddress, deviceId) {
//     try {
//       const user = await User.findById(userId);
//       if (!user) throw new Error('User not found');
//       if (!user.oauthProvider || user.oauthProvider !== provider) throw new Error('Provider not linked');

//       user.oauthProvider = null;
//       user.oauthId = null;
//       await user.save();

//       await AuditLog.logAction({
//         userId,
//         action: 'OAUTH_PROVIDER_UNLINKED',
//         ipAddress,
//         status: 'SUCCESS',
//         severity: 'MEDIUM',
//         metadata: { provider, deviceId },
//       });

//       UserEmitter.emit('oauth:unlinked', {
//         userId,
//         provider,
//         timestamp: new Date(),
//       });

//       return { success: true };
//     } catch (error) {
//       logger.error('OAuth provider unlink failed', { error: error.message, userId });
//       throw error;
//     }
//   }
// }

// export default OAuthService;
 



import axios from 'axios';
import crypto from 'crypto';
import UserEmitter from '../events/emitters/user.emitter.js';
import LoggerUtil from '../utils/logger.util.js';
import User from '../models/User.js';
import UserProfile from '../models/UserProfile.js';
import Session from '../models/Session.js';
import OAuthClient from '../models/OAuthClient.js';
import AuditLog from '../models/AuditLog.js';
import LoginAttempt from '../models/LoginAttempt.js';
import Device from '../models/Device.js';
import oauthConfig from '../config/auth/oauth.config.js';
import SessionService from './session.service.js';

// Initialize logger instance
const logger = new LoggerUtil();

class OAuthService {
  // Initiate OAuth flow
  static async initiateOAuthFlow(provider, redirectUri, state) {
    try {
      const providerConfig = oauthConfig.providers[provider];
      if (!providerConfig) throw new Error('Unsupported OAuth provider');

      const authUrl = new URL(providerConfig.authUrl);
      const params = {
        client_id: providerConfig.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: providerConfig.scopes.join(' '),
        state,
      };
      Object.entries(params).forEach(([key, value]) => authUrl.searchParams.append(key, value));

      return { authUrl: authUrl.toString() };
    } catch (error) {
      logger.error('OAuth flow initiation failed', { error: error.message, provider });
      throw error;
    }
  }

  // Handle OAuth callback
  static async handleOAuthCallback(provider, code, state, redirectUri, ipAddress, deviceData) {
    try {
      const providerConfig = oauthConfig.providers[provider];
      if (!providerConfig) throw new Error('Unsupported OAuth provider');

      const tokenResponse = await axios.post(providerConfig.tokenUrl, {
        client_id: providerConfig.clientId,
        client_secret: providerConfig.clientSecret,
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });

      const accessToken = tokenResponse.data.access_token;
      if (!accessToken) throw new Error('Failed to retrieve access token');

      const userInfo = await axios.get(providerConfig.userInfoUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const email = userInfo.data.email || userInfo.data.email_addresses?.[0];
      if (!email) throw new Error('Email not provided by provider');

      let user = await User.findOne({ email });
      let userId = user?._id;

      if (!user) {
        const randomPassword = crypto.randomBytes(16).toString('hex');
        user = new User({
          email,
          password: randomPassword,
          oauthProvider: provider,
          oauthId: userInfo.data.id || userInfo.data.sub,
        });
        await user.save();
        userId = user._id;

        const profile = new UserProfile({
          userId,
          firstName: userInfo.data.given_name,
          lastName: userInfo.data.family_name,
          picture: userInfo.data.picture,
        });
        await profile.save();
      } else if (!user.oauthProvider || user.oauthProvider !== provider) {
        user.oauthProvider = provider;
        user.oauthId = userInfo.data.id || userInfo.data.sub;
        await user.save();
      }

      const device = await Device.registerDevice(userId, {
        deviceType: deviceData.deviceType || 'unknown',
        deviceName: deviceData.deviceName,
        os: deviceData.os,
        browser: deviceData.browser,
        userAgent: deviceData.userAgent,
      });

      const session = await SessionService.createSession(userId, ipAddress, device.deviceId);

      await LoginAttempt.recordAttempt(userId, ipAddress, 'login', 'success', {
        deviceId: device.deviceId,
        metadata: { provider, source: 'oauth' },
      });

      await AuditLog.logAction({
        userId,
        action: 'OAUTH_LOGIN',
        ipAddress,
        status: 'SUCCESS',
        severity: 'LOW',
        metadata: { provider, deviceId: device.deviceId },
      });

      UserEmitter.emit('login:success', {
        userId,
        provider,
        timestamp: new Date(),
      });

      return {
        userId,
        sessionId: session.sessionId,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
      };
    } catch (error) {
      await LoginAttempt.recordAttempt(null, ipAddress, 'login', 'failed', {
        failureReason: 'oauth_error',
        metadata: { provider },
      });
      logger.error('OAuth callback failed', { error: error.message, provider });
      throw error;
    }
  }

  // Unlink OAuth provider
  static async unlinkOAuthProvider(userId, provider, ipAddress, deviceId) {
    try {
      const user = await User.findById(userId);
      if (!user) throw new Error('User not found');
      if (!user.oauthProvider || user.oauthProvider !== provider) throw new Error('Provider not linked');

      user.oauthProvider = null;
      user.oauthId = null;
      await user.save();

      await AuditLog.logAction({
        userId,
        action: 'OAUTH_PROVIDER_UNLINKED',
        ipAddress,
        status: 'SUCCESS',
        severity: 'MEDIUM',
        metadata: { provider, deviceId },
      });

      UserEmitter.emit('oauth:unlinked', {
        userId,
        provider,
        timestamp: new Date(),
      });

      return { success: true };
    } catch (error) {
      logger.error('OAuth provider unlink failed', { error: error.message, userId });
      throw error;
    }
  }
}

export default OAuthService;
