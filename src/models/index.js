 
/**
 * index.js
 * Centralized model exports for auth-service-phase3-kafka
 * Provides access to all authentication-related Mongoose models
 */

import User from './User.js';
import Session from './Session.js';
import UserProfile from './UserProfile.js';
import MFAToken from './MFAToken.js';
import RefreshToken from './RefreshToken.js';
import AuditLog from './AuditLog.js';
import PasswordHistory from './PasswordHistory.js';
import OAuthClient from './OAuthClient.js';
import LoginAttempt from './LoginAttempt.js';
import Device from './Device.js';

export {
  User,
  Session,
  UserProfile,
  MFAToken,
  RefreshToken,
  AuditLog,
  PasswordHistory,
  OAuthClient,
  LoginAttempt,
  Device,
};
 
