 
/**
 * testData.js
 * Professional-level seeder for test data in auth-service-phase3-kafka
 * Creates test users and sessions for development
 * Compliant with NIST 800-63B and OWASP guidelines
 */

import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import LoggerUtil from '../../utils/logger.util.js';
import CryptoUtil from '../../utils/crypto.util.js';

const TEST_USERS = [
  {
    userId: CryptoUtil.generateUUID(),
    email: 'test1@xai.com',
    password: 'TestPass123!',
    role: 'user',
    createdAt: new Date(),
  },
  {
    userId: CryptoUtil.generateUUID(),
    email: 'test2@xai.com',
    password: 'TestPass123!',
    role: 'user',
    createdAt: new Date(),
  },
];

const TEST_SESSIONS = TEST_USERS.map((user) => ({
  sessionId: CryptoUtil.generateUUID(),
  userId: user.userId,
  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
  createdAt: new Date(),
}));

async function seedTestData() {
  try {
    if (process.env.NODE_ENV !== 'development') {
      LoggerUtil.warn('Test data seeding skipped in non-development environment');
      return;
    }

    const users = mongoose.connection.collection('users');
    const sessions = mongoose.connection.collection('sessions');

    for (const user of TEST_USERS) {
      const existing = await users.findOne({ email: user.email });
      if (!existing) {
        const hashedPassword = await bcrypt.hash(user.password, 12);
        await users.insertOne({
          ...user,
          password: hashedPassword,
        });
        LoggerUtil.info('Test user seeded', { email: user.email });
      }
    }

    for (const session of TEST_SESSIONS) {
      const existing = await sessions.findOne({ sessionId: session.sessionId });
      if (!existing) {
        await sessions.insertOne(session);
        LoggerUtil.info('Test session seeded', { sessionId: session.sessionId });
      }
    }

    LoggerUtil.info('Test data seeded successfully');
  } catch (error) {
    LoggerUtil.error('Test data seeding failed', { error: error.message });
    throw error;
  }
}

export default seedTestData;
 
